-- SI-BMS 2.1.2: penomoran transaksional, tanpa mengubah nomor yang sudah tersimpan.
-- Jalankan hanya sesudah migration_2_1_0.sql. Cadangkan database sebelum menjalankan.
begin;
lock table public.records in share row exclusive mode;
create table if not exists public.bms_member_counter_v212 (
 id smallint primary key check(id=1),
 last_number bigint not null check(last_number between 0 and 999999)
);
alter table public.bms_member_counter_v212 enable row level security;
revoke all on public.bms_member_counter_v212 from public,anon,authenticated,service_role;
-- Awal migrasi menjaga batas tertinggi sequence lama dan nomor yang telah diterbitkan.
-- Jika migrasi diulang, jangan menaikkan ulang counter dari sequence yang sudah dipensiunkan.
insert into public.bms_member_counter_v212(id,last_number)
select 1,greatest(
 (select case when is_called then last_value else 0 end from public.member_seq),
 coalesce((select max(substring(member_number from '^BMS-[0-9]{4}-([0-9]{6})$')::bigint)
           from public.records where kind='member'),0))
where not exists(select 1 from public.bms_member_counter_v212 where id=1);
-- Cegah migrasi yang tidak cocok dengan pola identitas terpasang.
do $$ begin
 if exists(select 1 from public.records where kind='member' and member_number is not null and member_number !~ '^BMS-[0-9]{4}-[0-9]{6}$')
 then raise exception 'Format nomor lama berbeda; tinjau sebelum migrasi';end if;
 if exists(select 1 from public.records where kind='member' and status='Aktif' and (member_number is null or verification_token is null))
 then raise exception 'Ada anggota aktif tanpa nomor atau QR; tinjau sebelum migrasi';end if;
end $$;
create or replace function public.prepare_record() returns trigger language plpgsql security definer set search_path='' as $$
declare parent uuid; seen uuid[]; val text; v_kind text; n bigint; existing_id boolean:=false;
begin
 if TG_OP='UPDATE' then
  if new.id<>old.id or new.kind<>old.kind then raise exception 'Identitas dan jenis data tidak dapat berubah'; end if;
  new.created_at=old.created_at;
 else new.created_at=now(); end if;
 new.updated_at=now();
 new.title=btrim(new.title);
 if exists(select 1 from jsonb_each(new.data) as x where jsonb_typeof(x.value)<>'string') then raise exception 'Nilai isian harus berupa teks'; end if;
 new.program_id=nullif(new.data->>'programId','')::uuid;
 new.unit_id=nullif(new.data->>'unitId','')::uuid;
 if new.program_id is not null then
  if new.kind not in ('activity','finance','document','oversight') or not exists(select 1 from public.records where id=new.program_id and kind='program') then raise exception 'Referensi program tidak valid'; end if;
 end if;
 if new.unit_id is not null then
  if not exists(select 1 from public.records where id=new.unit_id and kind='unit') then raise exception 'Referensi unit tidak valid'; end if;
  if new.kind='unit' then
   perform pg_advisory_xact_lock(9826411);
   parent=new.unit_id; seen=array[new.id];
   while parent is not null loop
    if parent=any(seen) then raise exception 'Relasi unit tidak boleh melingkar'; end if;
    seen=array_append(seen,parent); select unit_id into parent from public.records where id=parent and kind='unit';
   end loop;
  end if;
 end if;
 if new.kind='finance' then
  val=coalesce(new.data->>'amount','');
  if val !~ '^[0-9]{1,15}$' or coalesce(new.data->>'direction','') not in ('Penerimaan','Pengeluaran') then raise exception 'Nilai atau jenis transaksi tidak valid'; end if;
  if val::numeric<=0 then raise exception 'Nilai transaksi wajib lebih dari nol'; end if;
 end if;
 if new.kind='program' and coalesce(new.data->>'year','') !~ '^[0-9]{4}$' then raise exception 'Tahun program wajib 4 digit'; end if;
 if new.kind='member' then
  if coalesce(btrim(new.data->>'contact'),'')='' or coalesce(btrim(new.data->>'domicile'),'')='' then raise exception 'Kontak dan domisili wajib diisi'; end if;
  if TG_OP='UPDATE' then
   new.member_number=old.member_number; new.verification_token=old.verification_token;
  else
   new.member_number=null; new.verification_token=null;
   -- Upsert menjalankan BEFORE INSERT meskipun baris sebenarnya akan di-UPDATE.
   -- Jika id telah ada, biarkan BEFORE UPDATE menerbitkan/mempertahankan nomor.
   select exists(select 1 from public.records where id=new.id) into existing_id;
   if not existing_id then
    -- Serialisasi INSERT anggota baru (termasuk calon). Periksa id lagi usai lock
    -- untuk menangani dua INSERT bersamaan dengan id sama.
    perform 1 from public.bms_member_counter_v212 where id=1 for update;
    if not found then raise exception 'Penghitung anggota belum tersedia';end if;
    select exists(select 1 from public.records where id=new.id) into existing_id;
   end if;
  end if;
  if new.status='Aktif' and not existing_id then
   if new.member_number is null then
    -- Penghitung tabel biasa merupakan bagian dari transaksi. Bila salah satu
    -- validasi berikutnya gagal, kenaikan juga dibatalkan.
    update public.bms_member_counter_v212 set last_number=last_number+1
     where id=1 and last_number<999999 returning last_number into n;
    if not found then raise exception 'Nomor anggota mencapai batas atau penghitung tidak tersedia';end if;
    new.member_number='BMS-'||to_char(now() at time zone 'Asia/Pontianak','YYYY')||'-'||lpad(n::text,6,'0');
   end if;
   if new.verification_token is null then new.verification_token=gen_random_uuid(); end if;
  elsif new.status<>'Aktif' then new.verification_token=null; end if;
 else new.member_number=null; new.verification_token=null; end if;
 return new;
end $$;

-- Check nyata sesudah INSERT/UPDATE; jangan menerima anggota aktif tanpa nomor/QR,
-- bahkan bila klien mencoba upsert bersamaan dengan perubahan data di luar aplikasi.
create or replace function public.bms_check_member_number_v212() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.kind='member' and new.status='Aktif' and (new.member_number is null or new.verification_token is null)
 then raise exception 'Anggota aktif wajib memiliki nomor dan QR';end if;
 return new;
end $$;
revoke all on function public.prepare_record(),public.bms_check_member_number_v212() from public,anon,authenticated,service_role;
drop trigger if exists zz_bms_check_member_number_v212 on public.records;
create trigger zz_bms_check_member_number_v212 after insert or update on public.records
 for each row execute function public.bms_check_member_number_v212();
commit;
