-- SI-BMS 2.0 | instalasi setelah migration_1_3_0.sql. Backup terlebih dahulu.
-- Tidak menghapus rekaman, profil, file, nomor KTA, register, akun, atau riwayat.
begin;
lock table public.records in share row exclusive mode;
alter table public.app_users drop constraint if exists app_users_role_check;
alter table public.app_users add constraint app_users_role_check check(role in ('admin','editor','reviewer','bendahara','ketua','wakil','sekretaris','kehormatan','pembina','pakar','koordinator','bala'));
create table if not exists public.bms_bidang(code text primary key, name text not null);
insert into public.bms_bidang values
('B01','Sosial dan Kemasyarakatan'),('B02','Budaya dan Adat Istiadat'),('B03','Kepemudaan dan Olahraga'),('B04','Pendidikan dan Akhlak'),('B05','Ekonomi dan Kesejahteraan Masyarakat'),('B06','Keamanan dan Lingkungan Hidup'),('B07','Publikasi dan Dokumentasi'),('B08','Hukum dan Advokasi'),('B09','Hubungan Perbatasan dan Organisasi'),('B10','Keagamaan'),('B11','Peranan Wanita'),('B12','Teknologi dan Informasi') on conflict(code) do nothing;
alter table public.bms_bidang enable row level security;
revoke all on public.bms_bidang from public,anon,authenticated;
grant select on public.bms_bidang to anon,authenticated;
drop policy if exists bidang_read on public.bms_bidang;
create policy bidang_read on public.bms_bidang for select to anon,authenticated using(true);
alter table public.app_users add column if not exists bidang_code text references public.bms_bidang(code);
alter table public.app_users add column if not exists member_id uuid references public.records(id) on delete restrict;
create unique index if not exists bms_account_member_unique on public.app_users(member_id) where member_id is not null;
alter table public.records add column if not exists bidang_code text references public.bms_bidang(code);
alter table public.records add column if not exists member_ref uuid references public.records(id) on delete restrict;
alter table public.records add column if not exists meeting_ref uuid references public.records(id) on delete restrict;
alter table public.records add column if not exists decision_ref uuid references public.records(id) on delete restrict;
alter table public.records add column if not exists complaint_owner uuid;
create index if not exists records_bidang_code on public.records(bidang_code);
-- Replace only kind/status constraints; preserve all existing data checks.
do $$ declare c record; begin for c in select conname from pg_constraint where conrelid='public.records'::regclass and contype='c' and (pg_get_constraintdef(oid) like '%kind%' or pg_get_constraintdef(oid) like '%status%') loop
 execute format('alter table public.records drop constraint %I',c.conname); end loop; end $$;
alter table public.records add constraint records_kind_v2 check(kind in ('member','board','program','activity','article','aspiration','letter','meeting','finance','asset','document','unit','decision','cooperation','oversight','internal_complaint','member_event','annual_report'));
alter table public.records add constraint records_status_v2 check (
 (kind='member' and status in ('Menunggu verifikasi','Aktif','Ditolak','Nonaktif','Dibekukan','Mengundurkan diri','Meninggal','Diberhentikan')) or
 (kind in ('board','unit') and status in ('Aktif','Nonaktif')) or
 (kind='program' and status in ('Rencana','Berjalan','Selesai','Ditunda')) or
 (kind='activity' and status in ('Draf','Terjadwal','Selesai','Dipublikasikan')) or
 (kind='article' and status in ('Draf','Dipublikasikan')) or
 (kind='aspiration' and status in ('Diterima','Diproses','Ditindaklanjuti','Ditutup')) or
 (kind='letter' and status in ('Draf','Tercatat','Diarsipkan')) or
 (kind='meeting' and status in ('Rencana','Selesai')) or
 (kind='finance' and status in ('Draf','Menunggu persetujuan','Disetujui','Tercatat')) or
 (kind='asset' and status in ('Baik','Rusak','Hilang','Dihapus')) or
 (kind='document' and status in ('Aktif','Diarsipkan')) or
 (kind='decision' and status in ('Draf','Ditetapkan','Ditindaklanjuti','Selesai')) or
 (kind='cooperation' and status in ('Draf','Menunggu persetujuan','Disetujui','Selesai')) or
 (kind='oversight' and status in ('Terbuka','Klarifikasi','Tindak lanjut','Selesai')) or
 (kind='internal_complaint' and status in ('Diterima','Klarifikasi','Pemeriksaan','Selesai')) or
 (kind='member_event' and status in ('Draf','Tercatat')) or
 (kind='annual_report' and status in ('Draf','Diperiksa','Disetujui'))
);
-- Existing helper remains safe for legacy RPCs: scoped roles deliberately excluded.
create or replace function public.can_manage_kind(k text) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((public.current_bms_role()='admin' and k<>'internal_complaint')
 or (public.current_bms_role() in ('editor','sekretaris') and k in ('board','program','activity','article','letter','meeting','asset','document','cooperation'))
 or (public.current_bms_role()='sekretaris' and k in ('member','member_event','decision','annual_report'))
 or (public.current_bms_role()='reviewer' and k in ('member','aspiration','member_event'))
 or (public.current_bms_role()='bendahara' and k in ('finance','asset','annual_report'))
 or (public.current_bms_role() in ('pakar','pembina','kehormatan') and k='oversight'),false)
$$;
create or replace function public.bms_own_bidang() returns text language sql stable security definer set search_path='' as $$select bidang_code from public.app_users where user_id=auth.uid()$$;
create or replace function public.bms_own_member() returns uuid language sql stable security definer set search_path='' as $$select u.member_id from public.app_users u join public.records r on r.id=u.member_id and r.kind='member' and r.status='Aktif' where u.user_id=auth.uid()$$;
create or replace function public.bms_write_row(k text,b text,owner uuid,d jsonb) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(public.can_manage_kind(k)
 or (public.current_bms_role()='koordinator' and k in ('program','activity') and b=public.bms_own_bidang())
 or (k='internal_complaint' and (public.current_bms_role() in ('ketua','kehormatan','pembina','pakar') and d->>'recipient'=public.current_bms_role()))
 or (k='internal_complaint' and public.current_bms_role()='bala' and owner=auth.uid() and public.bms_own_member() is not null),false)
$$;
create or replace function public.bms_read_row(k text,b text,rid uuid,owner uuid,st text,d jsonb) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(public.bms_write_row(k,b,owner,d)
 or (k='unit' and public.current_bms_role() is not null and public.current_bms_role()<>'bala')
 or (public.current_bms_role() in ('ketua','wakil','pakar','pembina','kehormatan') and k in ('board','program','activity','meeting','decision','cooperation','finance','asset','oversight','annual_report'))
 or (public.current_bms_role()='bendahara' and k in ('program','decision'))
 or (public.current_bms_role()='bala' and ((k='member' and rid=public.bms_own_member()) or (k='annual_report' and st='Disetujui' and d->>'publicToMembers'='Ya' and public.bms_own_member() is not null))),false)
$$;
drop policy if exists records_read on public.records;
drop policy if exists records_insert on public.records;
drop policy if exists records_update on public.records;
drop policy if exists records_delete on public.records;
create policy records_read on public.records for select to authenticated using(public.bms_read_row(kind,bidang_code,id,complaint_owner,status,data));
create policy records_insert on public.records for insert to authenticated with check(public.bms_write_row(kind,bidang_code,complaint_owner,data) and (kind<>'internal_complaint' or public.current_bms_role()='bala'));
create policy records_update on public.records for update to authenticated using(public.bms_write_row(kind,bidang_code,complaint_owner,data)) with check(public.bms_write_row(kind,bidang_code,complaint_owner,data));
create policy records_delete on public.records for delete to authenticated using(public.bms_write_row(kind,bidang_code,complaint_owner,data) and kind not in ('internal_complaint','member_event','finance','decision','annual_report','member','board','oversight','cooperation'));
-- Configure existing Auth users without creating passwords or impersonating users.
create or replace function public.bms_assign_role(p_user uuid,p_role text,p_bidang text,p_member uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if public.current_bms_role() is distinct from 'admin' then raise exception 'Hanya Admin utama';end if;
 if p_user=auth.uid() and p_role<>'admin' then raise exception 'Tidak boleh menurunkan peran sendiri';end if;
 if not exists(select 1 from auth.users where id=p_user) then raise exception 'UUID akun Auth tidak ditemukan';end if;
 if p_role='koordinator' and not exists(select 1 from public.bms_bidang where code=p_bidang) then raise exception 'Bidang wajib dipilih';end if;
 if p_role='bala' and not exists(select 1 from public.records where id=p_member and kind='member' and status='Aktif') then raise exception 'Relasi Bala aktif wajib';end if;
 insert into public.app_users(user_id,role,bidang_code,member_id) values(p_user,p_role,case when p_role='koordinator' then p_bidang end,case when p_role='bala' then p_member end)
 on conflict(user_id) do update set role=excluded.role,bidang_code=excluded.bidang_code,member_id=excluded.member_id;
 insert into public.audit_log(actor,record_id,kind,action) values(auth.uid(),p_user,'app_user','ASSIGN_ROLE');
end $$;
create or replace function public.bms_roles_list() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if public.current_bms_role() is distinct from 'admin' then raise exception 'Akses ditolak';end if;
 return (select coalesce(jsonb_agg(to_jsonb(x) order by x.role),'[]'::jsonb) from public.app_users x);
end $$;
create or replace function public.prepare_record() returns trigger language plpgsql security definer set search_path='' as $$
declare parent uuid; seen uuid[]; val text; v_kind text;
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
  if TG_OP='UPDATE' then new.member_number=old.member_number; new.verification_token=old.verification_token;
  else new.member_number=null; new.verification_token=null; end if;
  if new.status='Aktif' then
   if new.member_number is null then new.member_number='BMS-'||to_char(now() at time zone 'Asia/Pontianak','YYYY')||'-'||lpad(nextval('public.member_seq')::text,6,'0'); end if;
   if new.verification_token is null then new.verification_token=gen_random_uuid(); end if;
  else new.verification_token=null; end if;
 else new.member_number=null; new.verification_token=null; end if;
 return new;
end $$;

-- Keep existing prepare_record trigger; this additional trigger executes after it.
create or replace function public.bms_prepare_v2() returns trigger language plpgsql security definer set search_path='' as $$
declare r text=public.current_bms_role(); threshold text; base date; expected date; n int; d jsonb;
begin
 new.bidang_code=nullif(new.data->>'bidang','');
 new.member_ref=nullif(new.data->>'memberId','')::uuid;
 new.meeting_ref=nullif(new.data->>'meetingId','')::uuid;
 new.decision_ref=nullif(new.data->>'decisionId','')::uuid;
 if new.member_ref is not null and not exists(select 1 from public.records where id=new.member_ref and kind='member') then raise exception 'Referensi Bala tidak valid';end if;
 if new.meeting_ref is not null and not exists(select 1 from public.records where id=new.meeting_ref and kind='meeting') then raise exception 'Referensi rapat tidak valid';end if;
 if new.decision_ref is not null and not exists(select 1 from public.records where id=new.decision_ref and kind='decision') then raise exception 'Referensi keputusan tidak valid';end if;
 if new.kind='activity' and new.program_id is not null then
  select bidang_code into new.bidang_code from public.records where id=new.program_id;
  if new.bidang_code is not null then new.data=jsonb_set(new.data,'{bidang}',to_jsonb(new.bidang_code));else new.data=new.data-'bidang';end if;
 end if;
 if new.kind='program' and TG_OP='UPDATE' and new.bidang_code is distinct from old.bidang_code and exists(select 1 from public.records where program_id=new.id) then raise exception 'Bidang program sudah digunakan kegiatan/transaksi; buat program baru';end if;
 if new.kind='finance' and new.program_id is not null then
  select bidang_code into new.bidang_code from public.records where id=new.program_id;
  if new.bidang_code is not null then new.data=jsonb_set(new.data,'{bidang}',to_jsonb(new.bidang_code));else new.data=new.data-'bidang';end if;
 end if;
 if r='koordinator' and new.kind='activity' and (new.status='Dipublikasikan' or new.data->>'public'='Ya') then raise exception 'Publikasi hanya oleh pengelola berwenang';end if;
 if new.kind='member_event' and TG_OP='UPDATE' and old.status='Tercatat' and (new.data is distinct from old.data or new.title<>old.title or new.status<>old.status) then raise exception 'Riwayat tercatat tidak dapat diubah';end if;
 if new.kind='member' and new.status='Aktif' and (TG_OP='INSERT' or old.status<>'Aktif' or new.data->>'memberType' is distinct from old.data->>'memberType') then
  if new.data->>'memberType' is null or new.data->>'memberType' not in ('Bala Pendiri','Bala Biasa','Bala Kehormatan') or coalesce(btrim(new.data->>'approvalRef'),'')='' then raise exception 'Isi jenis Bala dan dasar persetujuan';end if;
  if new.data->>'memberType'='Bala Biasa' and (new.data->>'eligibleWni' is distinct from 'Ya' or new.data->>'eligibleAge' is distinct from 'Ya' or new.data->>'conduct' is distinct from 'Ya' or new.data->>'adartConsent' is distinct from 'Ya') then raise exception 'Verifikasi semua persyaratan Pasal 13';end if;
 end if;
 if new.kind='member' and TG_OP='UPDATE' and new.status is distinct from old.status and new.status in ('Dibekukan','Mengundurkan diri','Meninggal','Diberhentikan') and coalesce(btrim(new.data->>'verificationNote'),'')='' then raise exception 'Catat dasar perubahan status';end if;
 if new.kind='board' and coalesce(new.data->>'start','')<>'' and coalesce(new.data->>'end','')<>'' then
  if (new.data->>'end')::date < (new.data->>'start')::date or (new.data->>'end')::date > ((new.data->>'start')::date+interval '4 years')::date then raise exception 'Masa bakti maksimal empat tahun';end if;
 end if;
 if new.kind='meeting' and coalesce(new.data->>'eligibleIds','')<>'' then
  if jsonb_typeof((new.data->>'eligibleIds')::jsonb)<>'array' or jsonb_typeof((new.data->>'presentIds')::jsonb)<>'array' or jsonb_array_length((new.data->>'eligibleIds')::jsonb)<>coalesce(nullif(new.data->>'eligibleCount','')::int,-1) or jsonb_array_length((new.data->>'presentIds')::jsonb)<>coalesce(nullif(new.data->>'presentCount','')::int,-1) or not ((new.data->>'eligibleIds')::jsonb @> (new.data->>'presentIds')::jsonb) then raise exception 'Register hadir tidak sesuai dengan jumlah hak suara';end if;
 end if;
 if new.kind='decision' and new.status<>'Draf' and (new.meeting_ref is null or coalesce(btrim(new.data->>'number'),'')='' or not exists(select 1 from public.records where id=new.meeting_ref and status='Selesai')) then raise exception 'Keputusan perlu nomor dan forum selesai';end if;
 if new.kind='asset' and new.status='Dihapus' and (TG_OP='INSERT' or old.status<>'Dihapus') and new.decision_ref is null then raise exception 'Penghapusan aset membutuhkan referensi keputusan';end if;
 if new.kind in ('finance','cooperation') then
  -- Rows already recorded in 1.x are preserved; irreversible values cannot be edited.
  if TG_OP='UPDATE' and old.status in ('Disetujui','Tercatat','Selesai') then
   if new.title is distinct from old.title or new.data is distinct from old.data then raise exception 'Data sudah disetujui / tercatat; buat koreksi terpisah';end if;
   if new.status<>old.status and not (old.status='Disetujui' and new.status=case when new.kind='finance' then 'Tercatat' else 'Selesai' end) then raise exception 'Transisi status tidak diperbolehkan';end if;
  end if;
  if new.status='Disetujui' and (TG_OP='INSERT' or old.status<>'Disetujui') and not (r='ketua' and TG_OP='UPDATE' and old.status='Menunggu persetujuan') then raise exception 'Persetujuan hanya melalui Ketua Umum';end if;
  if new.kind='finance' then
   if new.status in ('Menunggu persetujuan','Tercatat','Disetujui') and (TG_OP='INSERT' or old.status is distinct from new.status) and (coalesce(btrim(new.data->>'reference'),'')='' or coalesce(new.data->>'date','')='' or coalesce(new.data->>'account','') not in ('Tunai','Bank')) then raise exception 'Tanggal, kas/rekening, dan bukti wajib';end if;
   if new.status='Tercatat' and new.data->>'direction'='Pengeluaran' and (TG_OP='INSERT' or old.status not in ('Disetujui','Tercatat')) then raise exception 'Pengeluaran membutuhkan persetujuan Ketua';end if;
   if new.status='Disetujui' and new.data->>'direction'='Pengeluaran' then
    select case when coalesce(btrim(data->>'expenseThresholdRef'),'')<>'' then data->>'expenseThreshold' else '' end into threshold from public.organization where id=1;
    if coalesce(threshold,'') !~ '^[0-9]{1,15}$' then raise exception 'Tetapkan batas nominal pengeluaran di Profil website terlebih dahulu';end if;
    if (new.data->>'amount')::numeric > threshold::numeric and not exists(select 1 from public.records q join public.records m on m.id=q.meeting_ref where q.id=new.decision_ref and q.kind='decision' and q.status<>'Draf' and m.data->>'meetingType'='Rapat Pengurus') then raise exception 'Pengeluaran melebihi batas memerlukan keputusan Rapat Pengurus';end if;
   end if;
  elsif new.status='Disetujui' and new.data->>'commitment'='Ya' and not exists(select 1 from public.records q join public.records m on m.id=q.meeting_ref where q.id=new.decision_ref and q.status<>'Draf' and m.data->>'meetingType'='Rapat Pengurus') then raise exception 'Komitmen keuangan/jangka panjang memerlukan keputusan Rapat Pengurus';end if;
  if new.kind='cooperation' and new.status='Selesai' and (TG_OP='INSERT' or old.status not in ('Disetujui','Selesai')) then raise exception 'Kerja sama belum disetujui';end if;
 end if;
 if new.kind='annual_report' then
  if new.status='Disetujui' and (TG_OP='INSERT' or old.status<>'Disetujui') and r<>'ketua' then raise exception 'Ringkasan disetujui Ketua';end if;
  if new.status='Diperiksa' and (TG_OP='INSERT' or old.status<>'Diperiksa') and r<>'pakar' then raise exception 'Pemeriksaan oleh Dewan Pakar';end if;
  if new.status='Disetujui' and new.data->>'category'='Tahunan' and (TG_OP='INSERT' or old.status not in ('Diperiksa','Disetujui')) then raise exception 'LPJ tahunan harus diperiksa Dewan Pakar';end if;
  if TG_OP='UPDATE' and old.status in ('Diperiksa','Disetujui') and (new.data is distinct from old.data or new.title<>old.title or (new.status<>old.status and not (old.status='Diperiksa' and new.status='Disetujui'))) then raise exception 'Laporan sudah diperiksa/disetujui; buat versi revisi baru';end if;
 end if;
 if new.kind='internal_complaint' then
  if TG_OP='INSERT' then
   if r is distinct from 'bala' or public.bms_own_member() is null then raise exception 'Hanya Bala aktif dapat mengajukan';end if;
   if coalesce(new.data->>'recipient','') not in ('ketua','kehormatan','pembina','pakar') or coalesce(btrim(new.data->>'description'),'')='' then raise exception 'Penerima dan fakta wajib';end if;
   new.complaint_owner=auth.uid();new.status='Diterima';
   -- discard client-provided handling fields; estimated 30 weekdays, confirmed by recipient
   base=(now() at time zone 'Asia/Pontianak')::date;expected=base;n=0;
   while n<30 loop expected=expected+1;if extract(isodow from expected)<6 then n=n+1;end if;end loop;
   new.data=jsonb_build_object('recipient',new.data->>'recipient','description',new.data->>'description','evidence',coalesce(new.data->>'evidence',''),'estimatedDue',expected::text);
  else
   if r='bala' then raise exception 'Pengajuan telah dikirim; hubungi penerima untuk tambahan';end if;
   new.complaint_owner=old.complaint_owner;
   if new.data->>'recipient' is distinct from old.data->>'recipient' or new.data->>'description' is distinct from old.data->>'description' or new.data->>'evidence' is distinct from old.data->>'evidence' or new.data->>'estimatedDue' is distinct from old.data->>'estimatedDue' or new.title<>old.title then raise exception 'Isi asli dan penerima pengaduan tidak dapat diubah';end if;
   if coalesce(new.data->>'due','')<>'' and (new.data->>'due')::date > (old.data->>'estimatedDue')::date and coalesce(btrim(new.data->>'extension'),'')='' then raise exception 'Catat alasan perpanjangan / hari libur';end if;
   if new.status='Selesai' and coalesce(btrim(new.data->>'result'),'')='' then raise exception 'Hasil kepada pelapor wajib';end if;
  end if;
 else new.complaint_owner=null;end if;
 return new;
end $$;
drop trigger if exists zz_bms_prepare_v2 on public.records;
create trigger zz_bms_prepare_v2 before insert or update on public.records for each row execute function public.bms_prepare_v2();
create or replace function public.bms_member_change() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.kind='member' and TG_OP='UPDATE' and new.status is distinct from old.status then
  insert into public.records(kind,title,status,data) values('member_event',left('Perubahan status: '||new.title,160),'Tercatat',jsonb_build_object('memberId',new.id::text,'category','Perubahan status otomatis','date',to_char(now() at time zone 'Asia/Pontianak','YYYY-MM-DD'),'description',old.status||' → '||new.status||'. '||coalesce(new.data->>'verificationNote',''),'approvalRef',coalesce(new.data->>'approvalRef','')));
 end if;
 return new;
end $$;
revoke all on function public.bms_member_change() from public,anon,authenticated;
drop trigger if exists bms_member_change on public.records;
create trigger bms_member_change after update on public.records for each row execute function public.bms_member_change();
-- Approval RPC executes as owner but explicitly checks Auth role and current state.
create or replace function public.bms_approval(p_id uuid,p_action text) returns void language plpgsql security definer set search_path='' as $$
declare x public.records%rowtype; r text=public.current_bms_role();
begin
 select * into x from public.records where id=p_id for update;
 if not found then raise exception 'Data tidak ditemukan';end if;
 if p_action='approve' and r='ketua' and x.kind in ('finance','cooperation') and x.status='Menunggu persetujuan' then
  update public.records set status='Disetujui' where id=p_id;
 elsif p_action='review' and r='pakar' and x.kind='annual_report' and x.status='Draf' then
  update public.records set status='Diperiksa' where id=p_id;
 elsif p_action='approve' and r='ketua' and x.kind='annual_report' and x.status in ('Draf','Diperiksa') then
  update public.records set status='Disetujui' where id=p_id;
 elsif p_action='return' and r='ketua' and x.kind in ('finance','cooperation') and x.status='Menunggu persetujuan' then
  update public.records set status='Draf' where id=p_id;
 else raise exception 'Peran atau status tidak berwenang';end if;
 insert into public.audit_log(actor,record_id,kind,action) values(auth.uid(),p_id,x.kind,upper(p_action));
end $$;
-- Approval audit can be read by audit users, not anonymous or member.
drop policy if exists audit_read on public.audit_log;
create policy audit_read on public.audit_log for select to authenticated using(public.current_bms_role() in ('admin','ketua','pakar') and kind<>'internal_complaint');
-- Internal complaint evidence must never be publicly served; recipient and reporter only.
create or replace function public.can_access_attachment(p_name text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.records where id::text=split_part(p_name,'/',1) and public.bms_write_row(kind,bidang_code,complaint_owner,data))
$$;
-- Forbid generic edit/reupload as member on existing complaints except evidence attachment;
-- allow read-only oversight access via separate read helper.
create or replace function public.bms_read_attachment(p_name text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.records where id::text=split_part(p_name,'/',1) and kind<>'annual_report' and
 (public.bms_write_row(kind,bidang_code,complaint_owner,data) or (public.current_bms_role() in ('ketua','pakar','pembina','kehormatan') and kind in ('program','activity','finance','asset','meeting','decision','oversight','cooperation'))))
$$;
create or replace function public.bms_delete_attachment(p_name text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.records where id::text=split_part(p_name,'/',1) and kind not in ('aspiration','internal_complaint','member','board','member_event','finance','decision','oversight','cooperation','annual_report') and public.bms_write_row(kind,bidang_code,complaint_owner,data))
$$;
revoke all on function public.bms_delete_attachment(text) from public,anon,authenticated;
grant execute on function public.bms_delete_attachment(text) to authenticated;
drop policy if exists bms_private_delete on storage.objects;
create policy bms_private_delete on storage.objects for delete to authenticated using(bucket_id='bms-private' and public.bms_delete_attachment(name));
drop policy if exists bms_private_read on storage.objects;
create policy bms_private_read on storage.objects for select to authenticated using(bucket_id='bms-private' and public.bms_read_attachment(name));
-- Public projection explicitly whitelists bidang; no private data or internal complaints.
create or replace function public.public_feed() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(item order by created_at desc),'[]'::jsonb) from (
 select r.created_at,jsonb_build_object('id',r.id,'kind',r.kind,'title',r.title,'status',r.status,'created_at',r.created_at,'data',
 case when r.kind='board' then jsonb_build_object('position',r.data->>'position','start',r.data->>'start','end',r.data->>'end','unitName',u.title,'bidang',r.bidang_code)
 else jsonb_build_object('category',r.data->>'category','date',r.data->>'date','photo',r.data->>'photo','place',r.data->>'place','description',r.data->>'description') end) item
 from public.records r left join public.records u on r.unit_id=u.id
 where (r.kind='article' and r.status='Dipublikasikan') or (r.kind='activity' and (r.status='Dipublikasikan' or (r.status in ('Terjadwal','Selesai') and r.data->>'public'='Ya'))) or (r.kind='board' and r.status='Aktif' and r.data->>'public'='Ya') order by r.created_at desc limit 500) t
$$;
create or replace function public.bms_check_org_v2() returns trigger language plpgsql set search_path='' as $$
begin
 if coalesce(new.data->>'expenseThreshold','')<>'' and (new.data->>'expenseThreshold' !~ '^[0-9]{1,15}$' or coalesce(btrim(new.data->>'expenseThresholdRef'),'')='') then raise exception 'Batas nominal wajib rupiah bulat dan nomor keputusan';end if;
 return new;
end $$;
drop trigger if exists bms_check_org_v2 on public.organization;
create trigger bms_check_org_v2 before update on public.organization for each row execute function public.bms_check_org_v2();
revoke all on function public.bms_check_org_v2() from public,anon,authenticated;
-- Existing draft output/receipt grants remain unchanged. New helpers use minimum grants.
revoke all on function public.bms_own_bidang(),public.bms_own_member(),public.bms_write_row(text,text,uuid,jsonb),public.bms_read_row(text,text,uuid,uuid,text,jsonb),public.bms_assign_role(uuid,text,text,uuid),public.bms_roles_list(),public.bms_prepare_v2(),public.bms_approval(uuid,text),public.bms_read_attachment(text) from public,anon,authenticated;
grant execute on function public.bms_own_bidang(),public.bms_own_member(),public.bms_write_row(text,text,uuid,jsonb),public.bms_read_row(text,text,uuid,uuid,text,jsonb),public.bms_assign_role(uuid,text,text,uuid),public.bms_roles_list(),public.bms_approval(uuid,text),public.bms_read_attachment(text) to authenticated;
create or replace function public.submit_public(p_kind text,p_title text,p_data jsonb) returns void language plpgsql security definer set search_path='' as $$
declare clean jsonb; s text; config jsonb;
begin
 if length(btrim(coalesce(p_title,''))) not between 1 and 160 or p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>15000 or p_data->>'consent'<>'Ya' or p_data->>'consent' is null then raise exception 'Data atau persetujuan tidak valid'; end if;
 select data into config from public.organization where id=1;
 if coalesce(btrim(config->>'privacy'),'')='' then raise exception 'Kebijakan privasi belum diterbitkan'; end if;
 if p_kind='member' then
  if config->>'registrationOpen' is distinct from 'Ya' then raise exception 'Pendaftaran ditutup'; end if;
  if coalesce(btrim(p_data->>'contact'),'')='' or coalesce(btrim(p_data->>'domicile'),'')='' then raise exception 'Kontak dan domisili wajib diisi'; end if;
  clean=jsonb_build_object('contact',left(p_data->>'contact',100),'email',left(coalesce(p_data->>'email',''),200),'domicile',left(p_data->>'domicile',200),'description',left(coalesce(p_data->>'description',''),4000)); s='Menunggu verifikasi';
  if p_data ? 'adartConsent' then
   if p_data->>'adartConsent' is distinct from 'Ya' or p_data->>'eligibleAge' is distinct from 'Ya' or p_data->>'eligibleWni' is distinct from 'Ya' or p_data->>'conduct' is distinct from 'Ya' then raise exception 'Konfirmasi syarat Pasal 13';end if;
   clean=clean||jsonb_build_object('memberType','Bala Biasa','eligibleWni','Ya','eligibleAge','Ya','conduct','Ya','adartConsent','Ya');
  end if;
 elsif p_kind='aspiration' then
  if config->>'aspirationOpen' is distinct from 'Ya' then raise exception 'Aspirasi ditutup'; end if;
  if coalesce(btrim(p_data->>'description'),'')='' then raise exception 'Isi aspirasi wajib diisi'; end if;
  clean=jsonb_build_object('sender',left(coalesce(p_data->>'sender',''),160),'contact',left(coalesce(p_data->>'contact',''),100),'description',left(p_data->>'description',4000)); s='Diterima';
 else raise exception 'Jenis pengajuan tidak valid'; end if;
 perform pg_advisory_xact_lock(9826412);
 if (select count(*) from public.records where kind in ('member','aspiration') and created_at>now()-interval '1 minute' and data ? 'consent_at')>=30 then raise exception 'Batas pengajuan tercapai, coba lagi'; end if;
 if exists(select 1 from public.records where kind=p_kind and title=btrim(p_title) and data->>'contact'=clean->>'contact' and created_at>now()-interval '2 minutes') then raise exception 'Pengajuan serupa sudah diterima'; end if;
 insert into public.records(kind,title,status,data) values(p_kind,btrim(p_title),s,clean||jsonb_build_object('consent_at',now()::text));
end $$;

commit;
