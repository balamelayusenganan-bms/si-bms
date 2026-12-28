-- SI-BMS 2.2.0: layanan partisipasi Bala. Setelah migration_2_1_8.sql.
-- Migrasi aditif, tidak mengubah akun, nomor KTA atau transaksi lama.
begin;
create table if not exists public.bms_eng_dues (
 id uuid primary key default gen_random_uuid(), member_id uuid not null references public.records(id) on delete restrict,
 amount bigint not null check(amount between 1 and 1000000000000), paid_on date not null,
 method text not null check(method in ('Tunai','Bank')), reference text not null, note text not null default '',
 status text not null default 'Menunggu verifikasi' check(status in ('Menunggu verifikasi','Disetujui','Ditolak')),
 response text not null default '', finance_id uuid unique references public.records(id) on delete restrict,
 created_at timestamptz not null default now(), reviewed_at timestamptz,
 check((status='Disetujui')=(finance_id is not null))
);
create unique index if not exists bms_eng_dues_reference on public.bms_eng_dues(member_id,lower(reference)) where status<>'Ditolak';
create table if not exists public.bms_eng_notices(
 id uuid primary key default gen_random_uuid(), title text not null, body text not null,
 status text not null default 'Terbit' check(status in ('Terbit','Arsip')), created_at timestamptz not null default now()
);
create table if not exists public.bms_eng_notice_reads(
 notice_id uuid references public.bms_eng_notices(id) on delete cascade, member_id uuid references public.records(id) on delete restrict,
 read_at timestamptz not null default now(), primary key(notice_id,member_id)
);
create table if not exists public.bms_eng_events(
 activity_id uuid primary key references public.records(id) on delete restrict, rsvp_open boolean not null default true
);
create table if not exists public.bms_eng_attendance(
 activity_id uuid references public.bms_eng_events(activity_id) on delete restrict, member_id uuid references public.records(id) on delete restrict,
 rsvp text check(rsvp in ('Hadir','Tidak hadir','Belum pasti')), attendance text check(attendance in ('Hadir','Tidak hadir')),
 updated_at timestamptz not null default now(), primary key(activity_id,member_id)
);
create table if not exists public.bms_eng_proposals(
 id uuid primary key default gen_random_uuid(), member_id uuid not null references public.records(id) on delete restrict,
 title text not null, body text not null, status text not null default 'Menunggu' check(status in ('Menunggu','Ditinjau','Diteruskan','Ditolak')),
 response text not null default '', created_at timestamptz not null default now()
);
create table if not exists public.bms_eng_library(
 id uuid primary key default gen_random_uuid(), title text not null, category text not null check(category in ('AD/ART','Peraturan organisasi','Pedoman','Dokumen lainnya')),
 body text not null default '', status text not null default 'Draf' check(status in ('Draf','Terbit','Arsip')),
 has_pdf boolean not null default false, created_at timestamptz not null default now()
);
do $$ declare t text; begin foreach t in array array['bms_eng_dues','bms_eng_notices','bms_eng_notice_reads','bms_eng_events','bms_eng_attendance','bms_eng_proposals','bms_eng_library'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
end loop; end $$;
-- Private storage; PDF readable by active private Bala only when published.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('bms-member-library','bms-member-library',false,10485760,array['application/pdf'])
 on conflict(id) do update set public=false,file_size_limit=10485760,allowed_mime_types=array['application/pdf'];
create or replace function public.bms_eng_file_v220(p_name text,p_write boolean) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.bms_eng_library d where p_name=d.id::text||'/document.pdf' and
 case when p_write then public.current_bms_role()='admin' and d.status='Draf'
 else public.current_bms_role()='admin' or (d.status='Terbit' and d.has_pdf and public.current_bms_role()='bala' and public.bms_own_member() is not null) end)
$$;
revoke all on function public.bms_eng_file_v220(text,boolean) from public,anon,authenticated;
grant execute on function public.bms_eng_file_v220(text,boolean) to authenticated;
drop policy if exists bms_eng_pdf_read on storage.objects;
create policy bms_eng_pdf_read on storage.objects for select to authenticated using(bucket_id='bms-member-library' and public.bms_eng_file_v220(name,false));
drop policy if exists bms_eng_pdf_insert on storage.objects;
create policy bms_eng_pdf_insert on storage.objects for insert to authenticated with check(bucket_id='bms-member-library' and public.bms_eng_file_v220(name,true));
drop policy if exists bms_eng_pdf_update on storage.objects;
create policy bms_eng_pdf_update on storage.objects for update to authenticated using(bucket_id='bms-member-library' and public.bms_eng_file_v220(name,true)) with check(bucket_id='bms-member-library' and public.bms_eng_file_v220(name,true));
-- Receipts only come from recorded income; no unpaid obligation or automatic payment.
create or replace function public.bms_eng_receipts_v220(p_mid uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'member_id',r.member_ref,'title',m.title,'number',m.member_number,
 'date',r.data->>'date','amount',r.data->>'amount','reference',r.data->>'reference','method',r.data->>'account') order by r.data->>'date' desc,r.created_at desc),'[]'::jsonb)
 from public.records r join public.records m on m.id=r.member_ref and m.kind='member'
 where r.kind='finance' and r.status='Tercatat' and r.data->>'source'='Iuran sukarela' and r.data->>'direction'='Penerimaan' and (p_mid is null or r.member_ref=p_mid)
$$;
revoke all on function public.bms_eng_receipts_v220(uuid) from public,anon,authenticated;
create or replace function public.bms_eng_member_v220() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare mid uuid=public.bms_own_member();
begin
 if public.current_bms_role() is distinct from 'bala' or mid is null then raise exception 'Akun pribadi Bala aktif diperlukan';end if;
 return jsonb_build_object(
 'receipts',public.bms_eng_receipts_v220(mid),
 'dues',coalesce((select jsonb_agg(to_jsonb(d)-'member_id' order by created_at desc) from public.bms_eng_dues d where member_id=mid),'[]'),
 'notices',coalesce((select jsonb_agg(to_jsonb(n)||jsonb_build_object('read',exists(select 1 from public.bms_eng_notice_reads where notice_id=n.id and member_id=mid)) order by n.created_at desc) from public.bms_eng_notices n where status='Terbit'),'[]'),
 'events',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'title',r.title,'date',r.data->>'date','location',r.data->>'location','open',e.rsvp_open and r.status in ('Terjadwal','Dipublikasikan'),'status',r.status,'rsvp',a.rsvp,'attendance',a.attendance) order by r.data->>'date' desc) from public.bms_eng_events e join public.records r on r.id=e.activity_id left join public.bms_eng_attendance a on a.activity_id=r.id and a.member_id=mid where r.kind='activity' and (r.status in ('Terjadwal','Selesai','Dipublikasikan') or a.attendance is not null)),'[]'),
 'proposals',coalesce((select jsonb_agg(to_jsonb(p)-'member_id' order by created_at desc) from public.bms_eng_proposals p where member_id=mid),'[]'),
 'library',coalesce((select jsonb_agg(to_jsonb(d) order by created_at desc) from public.bms_eng_library d where status='Terbit'),'[]')
 );
end $$;
create or replace function public.bms_eng_unread_v220() returns integer language plpgsql stable security definer set search_path='' as $$
declare mid uuid=public.bms_own_member();
begin
 if public.current_bms_role() is distinct from 'bala' or mid is null then raise exception 'Akun pribadi Bala aktif diperlukan';end if;
 return (select count(*)::integer from public.bms_eng_notices n where n.status='Terbit' and not exists(select 1 from public.bms_eng_notice_reads r where r.notice_id=n.id and r.member_id=mid));
end $$;
revoke all on function public.bms_eng_unread_v220() from public,anon,authenticated;
grant execute on function public.bms_eng_unread_v220() to authenticated;
create or replace function public.bms_eng_admin_v220() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare role_name text=public.current_bms_role(); result jsonb;
begin
 if coalesce(role_name,'') not in ('admin','bendahara') then raise exception 'Akses pengelola diperlukan';end if;
 result=jsonb_build_object('receipts',public.bms_eng_receipts_v220(null),
 'dues',coalesce((select jsonb_agg(to_jsonb(d)||jsonb_build_object('title',m.title,'number',m.member_number) order by d.created_at desc) from public.bms_eng_dues d join public.records m on m.id=d.member_id),'[]'));
 if role_name='admin' then result=result||jsonb_build_object(
 'members',coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',title,'number',member_number) order by member_number) from public.records where kind='member' and status='Aktif'),'[]'),
 'notices',coalesce((select jsonb_agg(to_jsonb(n)||jsonb_build_object('read_count',(select count(*) from public.bms_eng_notice_reads where notice_id=n.id)) order by created_at desc) from public.bms_eng_notices n),'[]'),
 'events',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'title',r.title,'date',r.data->>'date','location',r.data->>'location','open',coalesce(e.rsvp_open,false),'enabled',e.activity_id is not null,'status',r.status) order by r.data->>'date' desc) from public.records r left join public.bms_eng_events e on e.activity_id=r.id where r.kind='activity' and (r.status in ('Terjadwal','Selesai','Dipublikasikan') or e.activity_id is not null)),'[]'),
 'attendance',coalesce((select jsonb_agg(to_jsonb(a)||jsonb_build_object('title',m.title,'number',m.member_number)) from public.bms_eng_attendance a join public.records m on m.id=a.member_id),'[]'),
 'proposals',coalesce((select jsonb_agg(to_jsonb(p)||jsonb_build_object('member_title',m.title,'number',m.member_number) order by p.created_at desc) from public.bms_eng_proposals p join public.records m on m.id=p.member_id),'[]'),
 'library',coalesce((select jsonb_agg(to_jsonb(d) order by created_at desc) from public.bms_eng_library d),'[]'));
 end if;
 return result;
end $$;
create or replace function public.bms_eng_action_v220(p_action text,p_payload jsonb default '{}') returns uuid
language plpgsql security definer set search_path='' as $$
declare role_name text=public.current_bms_role(); mid uuid; rid uuid; fid uuid; aid uuid; q public.bms_eng_dues%rowtype;
 title_val text=btrim(coalesce(p_payload->>'title','')); body_val text=btrim(coalesce(p_payload->>'body',''));
 response_val text=btrim(coalesce(p_payload->>'response','')); ref_val text=btrim(coalesce(p_payload->>'reference',''));
 status_val text=coalesce(p_payload->>'status',''); method_val text=coalesce(p_payload->>'method','');
 paid date; amount_val bigint; category_val text=coalesce(p_payload->>'category',''); open_val boolean;
begin
 if jsonb_typeof(p_payload)<>'object' or octet_length(p_payload::text)>65000 then raise exception 'Data pengajuan tidak valid atau terlalu panjang';end if;
 if p_action in ('dues_submit','notice_read','rsvp','proposal_submit') then
  mid=public.bms_own_member();
  if role_name is distinct from 'bala' or mid is null then raise exception 'Akun pribadi Bala aktif diperlukan';end if;
 elsif p_action='dues_review' then
  if coalesce(role_name,'') not in ('admin','bendahara') then raise exception 'Verifikasi oleh Admin Utama atau Bendahara';end if;
 elsif p_action in ('notice_publish','notice_archive','event_config','attendance','proposal_review','library_draft','library_publish','library_archive') then
  if role_name is distinct from 'admin' then raise exception 'Akses Admin Utama diperlukan';end if;
 else raise exception 'Tindakan tidak dikenal';end if;
 rid=nullif(p_payload->>'id','')::uuid;
 if length(response_val)>2000 then raise exception 'Catatan maksimal 2000 karakter';end if;
 case p_action
 when 'dues_submit' then
  if coalesce(p_payload->>'amount','') !~ '^[0-9]{1,13}$' or method_val not in ('Tunai','Bank') or length(ref_val) not between 1 and 200 or length(body_val)>2000 then raise exception 'Nominal, metode, referensi dan keterangan tidak valid';end if;
  paid=(p_payload->>'date')::date; amount_val=(p_payload->>'amount')::bigint;
  if paid is null or paid> (now() at time zone 'Asia/Pontianak')::date or paid<'1900-01-01' or amount_val not between 1 and 1000000000000 then raise exception 'Tanggal atau nominal tidak valid';end if;
  insert into public.bms_eng_dues(member_id,amount,paid_on,method,reference,note) values(mid,amount_val,paid,method_val,ref_val,body_val) returning id into rid;
 when 'dues_review' then
  select * into q from public.bms_eng_dues where id=rid for update;
  if not found or q.status<>'Menunggu verifikasi' then raise exception 'Pengajuan sudah diproses atau tidak ditemukan';end if;
  if status_val='Ditolak' then
   if response_val='' then raise exception 'Alasan penolakan wajib';end if;
   update public.bms_eng_dues set status=status_val,response=response_val,reviewed_at=now() where id=rid;
  elsif status_val='Disetujui' then
   if not exists(select 1 from public.records where id=q.member_id and kind='member' and status='Aktif') then raise exception 'Bala tidak aktif';end if;
   -- Serialise creation against concurrent inserts to ledger, including manual input.
   lock table public.records in share row exclusive mode;
   fid=nullif(p_payload->>'finance_id','')::uuid;
   if fid is not null then
    if not exists(select 1 from public.records r where r.id=fid and r.kind='finance' and r.status='Tercatat' and r.member_ref=q.member_id and r.data->>'source'='Iuran sukarela' and r.data->>'direction'='Penerimaan' and r.data->>'amount'=q.amount::text and r.data->>'date'=q.paid_on::text and r.data->>'account'=q.method and lower(btrim(r.data->>'reference'))=lower(q.reference)) then raise exception 'Transaksi lama tidak sesuai dengan bukti, nominal, tanggal, kas dan Bala';end if;
   else
    if exists(select 1 from public.records r where r.kind='finance' and r.status='Tercatat' and r.member_ref=q.member_id and r.data->>'source'='Iuran sukarela' and r.data->>'direction'='Penerimaan' and lower(btrim(r.data->>'reference'))=lower(q.reference)) then raise exception 'Ada transaksi serupa. Periksa dan hubungkan transaksi yang telah tercatat, jangan catat ganda.';end if;
    insert into public.records(kind,title,status,data) values('finance','Penerimaan iuran sukarela','Tercatat',jsonb_build_object('direction','Penerimaan','source','Iuran sukarela','memberId',q.member_id,'amount',q.amount::text,'date',q.paid_on::text,'account',q.method,'reference',q.reference,'description','Konfirmasi iuran Bala terverifikasi')) returning id into fid;
   end if;
   update public.bms_eng_dues set status=status_val,response=response_val,finance_id=fid,reviewed_at=now() where id=rid;
  else raise exception 'Keputusan tidak valid';end if;
 when 'notice_publish' then
  if length(title_val) not between 1 and 200 or length(body_val) not between 1 and 10000 then raise exception 'Judul dan isi informasi wajib';end if;
  insert into public.bms_eng_notices(title,body) values(title_val,body_val) returning id into rid;
 when 'notice_archive' then
  update public.bms_eng_notices set status='Arsip' where id=rid and status='Terbit';if not found then raise exception 'Informasi tidak ditemukan atau sudah diarsipkan';end if;
 when 'notice_read' then
  if not exists(select 1 from public.bms_eng_notices where id=rid and status='Terbit') then raise exception 'Informasi tidak tersedia';end if;
  insert into public.bms_eng_notice_reads(notice_id,member_id) values(rid,mid) on conflict do nothing;
 when 'event_config' then
  open_val=(p_payload->>'open')::boolean;
  if open_val is null or not exists(select 1 from public.records where id=rid and kind='activity' and (status in ('Terjadwal','Dipublikasikan') or (status='Selesai' and not open_val))) then raise exception 'Kegiatan belum siap atau telah selesai';end if;
  insert into public.bms_eng_events(activity_id,rsvp_open) values(rid,open_val) on conflict(activity_id) do update set rsvp_open=excluded.rsvp_open;
 when 'rsvp' then
  if status_val not in ('Hadir','Tidak hadir','Belum pasti') then raise exception 'Pilihan kehadiran tidak valid';end if;
  perform 1 from public.bms_eng_events e join public.records r on r.id=e.activity_id where e.activity_id=rid and e.rsvp_open and r.status in ('Terjadwal','Dipublikasikan') for update of e;
  if not found then raise exception 'Konfirmasi kehadiran ditutup';end if;
  insert into public.bms_eng_attendance(activity_id,member_id,rsvp) values(rid,mid,status_val) on conflict(activity_id,member_id) do update set rsvp=excluded.rsvp,updated_at=now();
 when 'attendance' then
  mid=(p_payload->>'member_id')::uuid;
  if status_val not in ('Hadir','Tidak hadir') or not exists(select 1 from public.records where id=mid and kind='member' and status='Aktif') or not exists(select 1 from public.bms_eng_events e join public.records r on r.id=e.activity_id where e.activity_id=rid and r.status in ('Terjadwal','Selesai','Dipublikasikan')) then raise exception 'Kegiatan atau Bala tidak valid';end if;
  insert into public.bms_eng_attendance(activity_id,member_id,attendance) values(rid,mid,status_val) on conflict(activity_id,member_id) do update set attendance=excluded.attendance,updated_at=now();
 when 'proposal_submit' then
  if length(title_val) not between 1 and 200 or length(body_val) not between 1 and 5000 then raise exception 'Judul dan uraian usulan wajib';end if;
  insert into public.bms_eng_proposals(member_id,title,body) values(mid,title_val,body_val) returning id into rid;
 when 'proposal_review' then
  if status_val not in ('Ditinjau','Diteruskan','Ditolak') or response_val='' then raise exception 'Status dan catatan tindak lanjut wajib';end if;
  update public.bms_eng_proposals set status=status_val,response=response_val where id=rid and status in ('Menunggu','Ditinjau');if not found then raise exception 'Usulan sudah final atau tidak ditemukan';end if;
 when 'library_draft' then
  if length(title_val) not between 1 and 200 or length(body_val)>50000 or category_val not in ('AD/ART','Peraturan organisasi','Pedoman','Dokumen lainnya') then raise exception 'Judul, kategori atau isi dokumen tidak valid';end if;
  if rid is null then insert into public.bms_eng_library(title,category,body) values(title_val,category_val,body_val) returning id into rid;
  else update public.bms_eng_library set title=title_val,category=category_val,body=body_val where id=rid and status='Draf';if not found then raise exception 'Dokumen bukan draf';end if;end if;
 when 'library_publish' then
  update public.bms_eng_library d set status='Terbit',has_pdf=exists(select 1 from storage.objects o where o.bucket_id='bms-member-library' and o.name=d.id::text||'/document.pdf') where d.id=rid and d.status='Draf' and (d.body<>'' or exists(select 1 from storage.objects o where o.bucket_id='bms-member-library' and o.name=d.id::text||'/document.pdf'));
  if not found then raise exception 'Draf kosong atau dokumen tidak ditemukan. Tambahkan isi/PDF.';end if;
 when 'library_archive' then
  update public.bms_eng_library set status='Arsip' where id=rid and status='Terbit';if not found then raise exception 'Dokumen tidak ditemukan atau belum terbit';end if;
 end case;
 insert into public.audit_log(actor,record_id,kind,action) values(auth.uid(),rid,'bala_engagement',upper(p_action));
 return rid;
end $$;
revoke all on function public.bms_eng_member_v220(),public.bms_eng_admin_v220(),public.bms_eng_action_v220(text,jsonb) from public,anon,authenticated;
grant execute on function public.bms_eng_member_v220(),public.bms_eng_admin_v220(),public.bms_eng_action_v220(text,jsonb) to authenticated;
commit;
