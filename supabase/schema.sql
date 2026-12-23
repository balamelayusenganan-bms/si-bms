-- SI-BMS Chapter 1–4 | instalasi sekali pada proyek Supabase BARU.
-- Baca README. Jangan jalankan pada database Chapter 1 yang sudah berisi data.
begin;
create table public.app_users (
 user_id uuid primary key references auth.users(id) on delete cascade,
 role text not null check(role in ('admin','editor','bendahara','reviewer'))
);
create table public.organization (
 id smallint primary key check(id=1),
 data jsonb not null default '{}'::jsonb check(jsonb_typeof(data)='object' and octet_length(data::text)<120000)
);
insert into public.organization values(1,'{"tagline":"Merawat identitas, memperkuat kebersamaan.","about":"","vision":"","mission":"","address":"","contact":"","logo":"","legal":"","adart":"","privacy":"","signatory":"","position":"","place":"","registrationOpen":"Tidak","aspirationOpen":"Tidak","primary":"#164b3c","gold":"#d5b46e"}');
create sequence public.member_seq; create sequence public.document_seq;
create table public.records (
 id uuid primary key default gen_random_uuid(),
 kind text not null check(kind in ('member','board','program','activity','article','aspiration','letter','meeting','finance','asset','document','unit')),
 title text not null check(length(btrim(title)) between 1 and 160),
 status text not null,
 data jsonb not null default '{}'::jsonb check(jsonb_typeof(data)='object' and octet_length(data::text)<100000),
 program_id uuid references public.records(id) on delete restrict,
 unit_id uuid references public.records(id) on delete restrict,
 member_number text unique,
 verification_token uuid unique,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check (
 (kind='member' and status in ('Menunggu verifikasi','Aktif','Ditolak','Nonaktif')) or
 (kind in ('board','unit') and status in ('Aktif','Nonaktif')) or
 (kind='program' and status in ('Rencana','Berjalan','Selesai','Ditunda')) or
 (kind='activity' and status in ('Draf','Terjadwal','Selesai','Dipublikasikan')) or
 (kind='article' and status in ('Draf','Dipublikasikan')) or
 (kind='aspiration' and status in ('Diterima','Diproses','Ditindaklanjuti','Ditutup')) or
 (kind='letter' and status in ('Draf','Tercatat','Diarsipkan')) or
 (kind='meeting' and status in ('Rencana','Selesai')) or
 (kind='finance' and status in ('Draf','Tercatat')) or
 (kind='asset' and status in ('Baik','Rusak','Hilang','Dihapus')) or
 (kind='document' and status in ('Aktif','Diarsipkan'))
 )
);
create index records_kind_status on public.records(kind,status);
create index records_program on public.records(program_id);
create index records_unit on public.records(unit_id);
create table public.document_outputs(
 id uuid primary key default gen_random_uuid(),
 number text not null unique,
 template text not null check(template in ('member','letter','meeting','activity','program','finance')),
 source_id uuid not null references public.records(id) on delete restrict,
 source_kind text not null,
 snapshot jsonb not null,
 created_at timestamptz not null default now(),
 actor uuid
);
create table public.audit_log(
 id bigint generated always as identity primary key,
 actor uuid, record_id uuid not null, kind text not null, action text not null,
 created_at timestamptz not null default now()
);
-- Setiap peran diperoleh dari akun Supabase Auth, bukan dari metadata klien.
create function public.current_bms_role() returns text language sql stable security definer set search_path='' as $$
 select role from public.app_users where user_id=auth.uid()
$$;
create function public.can_manage_kind(k text) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(public.current_bms_role()='admin'
 or (public.current_bms_role()='editor' and k in ('board','program','activity','article','letter','meeting','asset','document'))
 or (public.current_bms_role()='reviewer' and k in ('member','aspiration'))
 or (public.current_bms_role()='bendahara' and k='finance'),false)
$$;
revoke all on function public.current_bms_role(),public.can_manage_kind(text) from public,anon,authenticated;
grant execute on function public.current_bms_role(),public.can_manage_kind(text) to authenticated;
alter table public.app_users enable row level security;
alter table public.organization enable row level security;
alter table public.records enable row level security;
alter table public.document_outputs enable row level security;
alter table public.audit_log enable row level security;
create policy own_role on public.app_users for select to authenticated using(user_id=auth.uid());
create policy org_admin_read on public.organization for select to authenticated using(public.current_bms_role()='admin');
create policy org_admin_update on public.organization for update to authenticated using(public.current_bms_role()='admin') with check(public.current_bms_role()='admin');
create policy records_read on public.records for select to authenticated using(public.can_manage_kind(kind) or (kind='program' and public.current_bms_role()='bendahara') or (kind='unit' and public.current_bms_role() is not null));
create policy records_insert on public.records for insert to authenticated with check(public.can_manage_kind(kind));
create policy records_update on public.records for update to authenticated using(public.can_manage_kind(kind)) with check(public.can_manage_kind(kind));
create policy records_delete on public.records for delete to authenticated using(public.can_manage_kind(kind));
create policy outputs_read on public.document_outputs for select to authenticated using(public.can_manage_kind(source_kind) and (template<>'program' or public.current_bms_role()='admin'));
create policy audit_read on public.audit_log for select to authenticated using(public.current_bms_role()='admin');
-- Satu kunci master program dan unit, validasi jenis referensi dan siklus induk.
create function public.prepare_record() returns trigger language plpgsql security definer set search_path='' as $$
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
  if new.kind not in ('activity','finance','document') or not exists(select 1 from public.records where id=new.program_id and kind='program') then raise exception 'Referensi program tidak valid'; end if;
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
create trigger records_prepare before insert or update on public.records for each row execute function public.prepare_record();
create function public.record_audit() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if TG_OP='DELETE' then insert into public.audit_log(actor,record_id,kind,action) values(auth.uid(),old.id,old.kind,TG_OP); return old;
 else insert into public.audit_log(actor,record_id,kind,action) values(auth.uid(),new.id,new.kind,TG_OP); return new; end if;
end $$;
create trigger records_audit after insert or update or delete on public.records for each row execute function public.record_audit();
create function public.record_output_audit() returns trigger language plpgsql security definer set search_path='' as $$
begin insert into public.audit_log(actor,record_id,kind,action) values(auth.uid(),new.id,'document_output','CREATE');return new;end $$;
create trigger outputs_audit after insert on public.document_outputs for each row execute function public.record_output_audit();
-- API publik: hanya kolom/field yang dipilih, tidak ada SELECT anonim pada tabel internal.
create function public.public_profile() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('tagline',data->>'tagline','about',data->>'about','vision',data->>'vision',
 'mission',data->>'mission','address',data->>'address','contact',data->>'contact','logo',data->>'logo',
 'legal',data->>'legal','adart',data->>'adart','privacy',data->>'privacy','registrationOpen',data->>'registrationOpen',
 'aspirationOpen',data->>'aspirationOpen','primary',data->>'primary','gold',data->>'gold') from public.organization where id=1
$$;
create function public.public_feed() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(item order by created_at desc),'[]'::jsonb) from (
 select r.created_at,jsonb_build_object('id',r.id,'kind',r.kind,'title',r.title,'status',r.status,'created_at',r.created_at,'data',
 case when r.kind='board' then jsonb_build_object('position',r.data->>'position','start',r.data->>'start','end',r.data->>'end','unitName',u.title)
 else jsonb_build_object('category',r.data->>'category','date',r.data->>'date','photo',r.data->>'photo','place',r.data->>'place','description',r.data->>'description') end) item
 from public.records r left join public.records u on r.unit_id=u.id
 where (r.kind='article' and r.status='Dipublikasikan')
 or (r.kind='activity' and (r.status='Dipublikasikan' or (r.status in ('Terjadwal','Selesai') and r.data->>'public'='Ya')))
 or (r.kind='board' and r.status='Aktif' and r.data->>'public'='Ya')
 order by r.created_at desc limit 500
 ) t
$$;
create function public.verify_member(p_token uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('number',r.member_number,'initials',coalesce((select string_agg(left(word,1)||'.',' ') from regexp_split_to_table(r.title,'\s+') word),''),'unit',coalesce(u.title,''),'active',true)
 from public.records r left join public.records u on r.unit_id=u.id
 where r.kind='member' and r.status='Aktif' and r.verification_token=p_token
$$;
-- Pendaftaran dan aspirasi hanya boleh dikirim oleh Pages Function setelah CAPTCHA.
-- Grants service_role saja; tidak ada pintasan anon/authenticated.
create function public.submit_public(p_kind text,p_title text,p_data jsonb) returns void language plpgsql security definer set search_path='' as $$
declare clean jsonb; s text; config jsonb;
begin
 if length(btrim(coalesce(p_title,''))) not between 1 and 160 or p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>15000 or p_data->>'consent'<>'Ya' or p_data->>'consent' is null then raise exception 'Data atau persetujuan tidak valid'; end if;
 select data into config from public.organization where id=1;
 if coalesce(btrim(config->>'privacy'),'')='' then raise exception 'Kebijakan privasi belum diterbitkan'; end if;
 if p_kind='member' then
  if config->>'registrationOpen' is distinct from 'Ya' then raise exception 'Pendaftaran ditutup'; end if;
  if coalesce(btrim(p_data->>'contact'),'')='' or coalesce(btrim(p_data->>'domicile'),'')='' then raise exception 'Kontak dan domisili wajib diisi'; end if;
  clean=jsonb_build_object('contact',left(p_data->>'contact',100),'email',left(coalesce(p_data->>'email',''),200),'domicile',left(p_data->>'domicile',200),'description',left(coalesce(p_data->>'description',''),4000)); s='Menunggu verifikasi';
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
-- Draf dokumen berasal dari rekaman yang berwenang dibaca; nomor register unik
-- dan snapshot berisi data sumber pada waktu dibuat. Bukan tanda tangan elektronik.
create function public.create_document_output(p_source uuid,p_template text) returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.records%rowtype; o public.document_outputs%rowtype; rel jsonb='[]'; prof jsonb; uname text;
begin
 select * into r from public.records where id=p_source;
 if not found or not public.can_manage_kind(r.kind) or p_template is distinct from r.kind or p_template not in ('member','letter','meeting','activity','program','finance') then raise exception 'Akses atau jenis dokumen tidak valid'; end if;
 if p_template='member' and r.status<>'Aktif' then raise exception 'Anggota belum aktif'; end if;
 if p_template='program' then
  if public.current_bms_role()<>'admin' then raise exception 'LPJ hanya untuk Admin utama'; end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at),'[]'::jsonb) into rel from public.records x where x.program_id=r.id and x.kind in ('finance','activity');
 end if;
 select data into prof from public.organization where id=1;
 select title into uname from public.records where id=r.unit_id;
 insert into public.document_outputs(number,template,source_id,source_kind,snapshot,actor)
 values ('BMS/REG/'||to_char(now() at time zone 'Asia/Pontianak','YYYY')||'/'||lpad(nextval('public.document_seq')::text,6,'0'),p_template,r.id,r.kind,
 jsonb_build_object('source',to_jsonb(r)-'verification_token','related',rel,'profile',prof,'unit',coalesce(uname,'')),auth.uid()) returning * into o;
 return to_jsonb(o);
end $$;
-- Storage bukti privat per rekaman; file publik benar-benar publik sejak diunggah.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('bms-private','bms-private',false,6291456,array['application/pdf','image/jpeg','image/png','image/webp','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']),
 ('bms-public','bms-public',true,6291456,array['image/jpeg','image/png','image/webp']);
create function public.can_access_attachment(p_name text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.records where id::text=split_part(p_name,'/',1) and public.can_manage_kind(kind))
$$;
create policy bms_private_read on storage.objects for select to authenticated using(bucket_id='bms-private' and public.can_access_attachment(name));
create policy bms_private_insert on storage.objects for insert to authenticated with check(bucket_id='bms-private' and public.can_access_attachment(name));
create policy bms_private_delete on storage.objects for delete to authenticated using(bucket_id='bms-private' and public.can_access_attachment(name));
create policy bms_public_media_insert on storage.objects for insert to authenticated with check(bucket_id='bms-public' and ((split_part(name,'/',1)='logo' and public.current_bms_role()='admin') or (split_part(name,'/',1)='media' and public.current_bms_role() in ('admin','editor'))));
create function public.prevent_orphan_files() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from storage.objects where bucket_id='bms-private' and split_part(name,'/',1)=old.id::text) then raise exception 'Hapus lampiran terkait terlebih dahulu';end if;
 return old;
end $$;
create trigger records_no_orphan before delete on public.records for each row execute function public.prevent_orphan_files();
-- Hak minimum: RLS plus GRANT. SECURITY DEFINER tidak boleh default EXECUTE publik.
revoke all on public.organization,public.records,public.app_users,public.audit_log,public.document_outputs from public,anon,authenticated;
revoke all on sequence public.member_seq,public.document_seq from public,anon,authenticated;
grant select on public.app_users,public.organization,public.records,public.document_outputs,public.audit_log to authenticated;
grant update on public.organization to authenticated;
grant insert,update,delete on public.records to authenticated;
revoke all on function public.public_profile(),public.public_feed(),public.verify_member(uuid),public.submit_public(text,text,jsonb),public.create_document_output(uuid,text),public.prepare_record(),public.record_audit(),public.record_output_audit(),public.can_access_attachment(text),public.prevent_orphan_files() from public,anon,authenticated;
grant execute on function public.public_profile(),public.public_feed(),public.verify_member(uuid) to anon,authenticated;
grant execute on function public.submit_public(text,text,jsonb) to service_role;
grant execute on function public.create_document_output(uuid,text),public.can_access_attachment(text) to authenticated;
commit;
-- Buat user di Authentication > Users, lalu jalankan dengan UUID aktual:
-- insert into public.app_users(user_id,role) values ('UUID_DARI_AUTH','admin');
-- Untuk perubahan peran: update public.app_users set role='editor' where user_id='UUID_AKTUAL';
