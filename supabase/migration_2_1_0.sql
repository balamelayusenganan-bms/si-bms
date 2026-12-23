-- SI-BMS 2.1 | Jalankan setelah migration_2_0_0.sql. Backup terlebih dahulu.
-- Menambah portal Bala, undangan privat, koreksi profil. Tidak menghapus data lama.
begin;
create table if not exists public.bms_portal_config (
 id smallint primary key check(id=1),
 invitations_enabled boolean not null default false
);
insert into public.bms_portal_config(id) values(1) on conflict do nothing;
create table if not exists public.bms_member_invites (
 id uuid primary key default gen_random_uuid(),
 member_id uuid not null references public.records(id) on delete restrict,
 target_email text not null check(length(target_email) between 3 and 254),
 token_hash bytea not null unique check(octet_length(token_hash)=32),
 created_by uuid not null,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null,
 redeemed_at timestamptz,
 redeemed_by uuid,
 revoked_at timestamptz
);
create index if not exists bms_member_invites_member on public.bms_member_invites(member_id,created_at desc);
create unique index if not exists bms_member_invites_pending on public.bms_member_invites(member_id) where redeemed_at is null and revoked_at is null;
create table if not exists public.bms_profile_requests (
 id uuid primary key default gen_random_uuid(),
 member_id uuid not null references public.records(id) on delete restrict,
 requested_by uuid not null,
 before_values jsonb not null,
 changes jsonb not null,
 reason text not null check(length(reason) between 1 and 1000),
 status text not null default 'Menunggu' check(status in ('Menunggu','Disetujui','Ditolak')),
 created_at timestamptz not null default now(),
 resolved_at timestamptz,
 resolved_by uuid,
 response text not null default '' check(length(response)<=1000)
);
create unique index if not exists bms_profile_requests_pending on public.bms_profile_requests(member_id) where status='Menunggu';
alter table public.bms_portal_config enable row level security;
alter table public.bms_member_invites enable row level security;
alter table public.bms_profile_requests enable row level security;
-- No direct reads/writes, not even by admin application role; each RPC checks authority.
revoke all on public.bms_portal_config,public.bms_member_invites,public.bms_profile_requests from public,anon,authenticated;

create or replace function public.bms_portal_config_v21() returns boolean language sql stable security definer set search_path='' as $$
 select invitations_enabled from public.bms_portal_config where id=1
$$;
create or replace function public.bms_set_invites_v21(p_enabled boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if public.current_bms_role() is distinct from 'admin' then raise exception 'Akses Admin utama diperlukan';end if;
 if p_enabled is null then raise exception 'Pengaturan tidak valid';end if;
 update public.bms_portal_config set invitations_enabled=p_enabled where id=1;
 insert into public.audit_log(actor,record_id,kind,action) values(auth.uid(),'00000000-0000-4000-8000-000000000021','portal_config',case when p_enabled then 'ENABLE_INVITATIONS' else 'PAUSE_INVITATIONS' end);
end $$;
-- Admin directory. Token hashes never returned, the token is returned only when created.
create or replace function public.bms_invite_directory_v21() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if public.current_bms_role() is distinct from 'admin' then raise exception 'Akses ditolak';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object(
   'member_id',r.id,'title',r.title,'number',r.member_number,'status',r.status,
   'contact_email',coalesce(r.data->>'email',''),'account_linked',u.user_id is not null,
   'invite_id',i.id,'target_email',i.target_email,'expires_at',i.expires_at,
   'invite_state',case when i.id is null then 'Belum ada' when i.redeemed_at is not null then 'Digunakan' when i.revoked_at is not null then 'Dicabut' when i.expires_at<=now() then 'Kedaluwarsa' else 'Menunggu' end
  ) order by r.title,r.id),'[]'::jsonb)
 from public.records r left join public.app_users u on u.member_id=r.id
 left join lateral(select z.id,z.target_email,z.expires_at,z.redeemed_at,z.revoked_at from public.bms_member_invites z where z.member_id=r.id order by z.created_at desc,z.id desc limit 1) i on true
 where r.kind='member');
end $$;
create or replace function public.bms_create_invite_v21(p_member uuid,p_email text) returns jsonb language plpgsql security definer set search_path='' as $$
declare token text; v_email text=lower(btrim(coalesce(p_email,''))); inv public.bms_member_invites%rowtype; r public.records%rowtype;
begin
 if public.current_bms_role() is distinct from 'admin' then raise exception 'Akses ditolak';end if;
 if not public.bms_portal_config_v21() then raise exception 'Aktivasi akun Bala sedang dijeda';end if;
 if length(v_email)>254 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'Email aktivasi tidak valid';end if;
 select * into r from public.records where id=p_member and kind='member' for update;
 if not found or r.status<>'Aktif' or r.member_number is null then raise exception 'Hanya Bala yang sudah aktif dan memiliki nomor dapat diundang';end if;
 if exists(select 1 from public.app_users where member_id=p_member) then raise exception 'Akun Bala sudah terhubung; gunakan pemulihan kata sandi';end if;
 -- Jangan arahkan undangan ke akun yang sudah berperan. Auth signup yang belum punya role boleh menebus.
 if exists(select 1 from public.app_users u join auth.users au on au.id=u.user_id where lower(au.email)=v_email) then raise exception 'Email sudah digunakan akun SI-BMS lain';end if;
 -- Serialize target email as well as member, prevents accidentally issuing concurrent active invites for same email.
 perform pg_advisory_xact_lock(hashtextextended(v_email,210021));
 if exists(select 1 from public.bms_member_invites where target_email=v_email and member_id<>p_member and redeemed_at is null and revoked_at is null and expires_at>now()) then raise exception 'Email sudah memiliki undangan aktif untuk Bala lain';end if;
 update public.bms_member_invites set revoked_at=now() where member_id=p_member and redeemed_at is null and revoked_at is null;
 token=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
 insert into public.bms_member_invites(member_id,target_email,token_hash,created_by,expires_at)
 values(p_member,v_email,sha256(convert_to(token,'UTF8')),auth.uid(),now()+interval '7 days') returning * into inv;
 insert into public.audit_log(actor,record_id,kind,action) values(auth.uid(),p_member,'member_invitation','ISSUE');
 return jsonb_build_object('id',inv.id,'token',token,'expires_at',inv.expires_at,'email',v_email);
end $$;
create or replace function public.bms_revoke_invite_v21(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare mid uuid;
begin
 if public.current_bms_role() is distinct from 'admin' then raise exception 'Akses ditolak';end if;
 update public.bms_member_invites set revoked_at=now() where id=p_id and redeemed_at is null and revoked_at is null returning member_id into mid;
 if mid is null then raise exception 'Undangan sudah ditutup atau digunakan';end if;
 insert into public.audit_log(actor,record_id,kind,action) values(auth.uid(),mid,'member_invitation','REVOKE');
end $$;
-- Anonymous preflight returns boolean only, requires both high-entropy token and exact email.
create or replace function public.bms_invite_check_v21(p_token text,p_email text) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(public.bms_portal_config_v21() and length(p_token)=64 and p_token ~ '^[a-f0-9]{64}$' and length(p_email)<=254 and exists(
 select 1 from public.bms_member_invites i join public.records r on r.id=i.member_id and r.kind='member' and r.status='Aktif'
 where i.token_hash=sha256(convert_to(p_token,'UTF8')) and i.target_email=lower(btrim(p_email)) and i.expires_at>now() and i.revoked_at is null and i.redeemed_at is null
 and not exists(select 1 from public.app_users u where u.member_id=i.member_id)),false)
$$;
-- Atomically redeem; verified Auth email must match admin's invitation; no role escalation.
create or replace function public.bms_redeem_invite_v21(p_token text) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid=auth.uid(); email text; i public.bms_member_invites%rowtype; memberrow public.records%rowtype; existing public.app_users%rowtype;
begin
 if uid is null or coalesce(length(p_token),0)<>64 or p_token !~ '^[a-f0-9]{64}$' then raise exception 'Undangan atau sesi tidak valid';end if;
 select lower(au.email) into email from auth.users au where au.id=uid and au.email_confirmed_at is not null;
 if email is null then raise exception 'Konfirmasi alamat email dahulu';end if;
 -- Lock member first, consistent with issuance and status update; then invitation.
 select * into i from public.bms_member_invites where token_hash=sha256(convert_to(p_token,'UTF8'));
 if not found or i.target_email<>email then raise exception 'Undangan tidak valid untuk akun ini';end if;
 select * into memberrow from public.records where id=i.member_id and kind='member' for update;
 if not found or memberrow.status<>'Aktif' then raise exception 'Keanggotaan tidak aktif';end if;
 select * into i from public.bms_member_invites where id=i.id for update;
 select * into existing from public.app_users where user_id=uid;
 if i.redeemed_by=uid and i.redeemed_at is not null and existing.role='bala' and existing.member_id=i.member_id then return jsonb_build_object('ok',true);end if;
 if not public.bms_portal_config_v21() or i.revoked_at is not null or i.redeemed_at is not null or i.expires_at<=now() then raise exception 'Undangan kedaluwarsa, dicabut atau sedang dijeda';end if;
 if existing.user_id is not null or exists(select 1 from public.app_users where member_id=i.member_id) then raise exception 'Akun atau Bala sudah terhubung';end if;
 insert into public.app_users(user_id,role,member_id) values(uid,'bala',i.member_id);
 update public.bms_member_invites set redeemed_at=now(),redeemed_by=uid where id=i.id;
 insert into public.audit_log(actor,record_id,kind,action) values(uid,i.member_id,'member_invitation','REDEEM');
 return jsonb_build_object('ok',true);
end $$;
-- Restrict legacy direct reads by Bala to complaints. Own profile and shared reports
-- are deliberately projected by this portal, excluding internal notes/attachments.
create or replace function public.bms_read_row(k text,b text,rid uuid,owner uuid,st text,d jsonb) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(public.bms_write_row(k,b,owner,d)
 or (k='unit' and public.current_bms_role() is not null and public.current_bms_role()<>'bala')
 or (public.current_bms_role() in ('ketua','wakil','pakar','pembina','kehormatan') and k in ('board','program','activity','meeting','decision','cooperation','finance','asset','oversight','annual_report'))
 or (public.current_bms_role()='bendahara' and k in ('program','decision')),false)
$$;
create or replace function public.bms_portal_snapshot_v21() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare mid uuid; r public.records%rowtype; account_email text; unitname text;
begin
 if public.current_bms_role() is distinct from 'bala' then raise exception 'Akses Bala diperlukan';end if;
 mid=public.bms_own_member();
 if mid is null then return jsonb_build_object('active',false);end if;
 select * into r from public.records where id=mid;
 select title into unitname from public.records where id=r.unit_id and kind='unit';
 select email into account_email from auth.users where id=auth.uid();
 return jsonb_build_object('active',true,'accountEmail',account_email,'unit',coalesce(unitname,''),
  'member',jsonb_build_object('id',r.id,'kind','member','title',r.title,'status',r.status,'member_number',r.member_number,'verification_token',r.verification_token,'created_at',r.created_at,'data',jsonb_build_object('contact',coalesce(r.data->>'contact',''),'email',coalesce(r.data->>'email',''),'domicile',coalesce(r.data->>'domicile',''),'memberType',coalesce(r.data->>'memberType',''))),
  'dues',(select coalesce(jsonb_agg(jsonb_build_object('date',x.data->>'date','amount',x.data->>'amount') order by x.data->>'date' desc,x.created_at desc),'[]'::jsonb) from public.records x where x.kind='finance' and x.member_ref=mid and x.status='Tercatat' and x.data->>'source'='Iuran sukarela' and x.data->>'direction'='Penerimaan'),
  'reports',(select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'title',x.title,'category',x.data->>'category','year',x.data->>'year','period',x.data->>'period','description',x.data->>'description','updated_at',x.updated_at) order by x.updated_at desc),'[]'::jsonb) from public.records x where x.kind='annual_report' and x.status='Disetujui' and x.data->>'publicToMembers'='Ya'),
  'recipients',(select coalesce(jsonb_agg(distinct u.role),'[]'::jsonb) from public.app_users u where u.role in ('ketua','kehormatan','pembina','pakar')));
end $$;
-- Do not accept new confidential complaints into an unstaffed recipient queue.
create or replace function public.bms_complaint_recipient_v21() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.kind='internal_complaint' and not exists(select 1 from public.app_users where role=new.data->>'recipient' and role in ('ketua','kehormatan','pembina','pakar')) then raise exception 'Penerima pengaduan internal belum memiliki akun aktif. Hubungi Sekretariat melalui jalur pribadi.';end if;
 return new;
end $$;
drop trigger if exists zz_bms_complaint_recipient_v21 on public.records;
create trigger zz_bms_complaint_recipient_v21 before insert on public.records for each row execute function public.bms_complaint_recipient_v21();

-- Correct contact profile only, never change role, status, membership number or token from Bala.
create or replace function public.bms_request_profile_v21(p_changes jsonb,p_reason text) returns uuid language plpgsql security definer set search_path='' as $$
declare mid uuid; r public.records%rowtype; clean jsonb='{}'; beforevals jsonb; k text; val jsonb; v text; rid uuid; reason text=btrim(coalesce(p_reason,''));
begin
 if public.current_bms_role() is distinct from 'bala' or public.bms_own_member() is null then raise exception 'Bala aktif diperlukan';end if;
 mid=public.bms_own_member();
 select * into r from public.records where id=mid and status='Aktif' for update;
 if not found then raise exception 'Keanggotaan tidak aktif';end if;
 if p_changes is null or jsonb_typeof(p_changes)<>'object' or octet_length(p_changes::text)>3000 or length(reason) not between 1 and 1000 then raise exception 'Isian koreksi tidak valid';end if;
 beforevals=jsonb_build_object('title',r.title,'contact',coalesce(r.data->>'contact',''),'domicile',coalesce(r.data->>'domicile',''),'email',coalesce(r.data->>'email',''));
 for k,val in select key,value from jsonb_each(p_changes) loop
  if k not in ('title','contact','domicile','email') or jsonb_typeof(val)<>'string' then raise exception 'Kolom koreksi tidak diizinkan';end if;
  v=btrim(val#>>'{}');
  if length(v)>(case k when 'title' then 160 when 'contact' then 100 else 200 end) or (k<>'email' and v='') or (k='email' and v<>'' and v !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') then raise exception 'Nilai koreksi tidak valid';end if;
  if v is distinct from beforevals->>k then clean=clean||jsonb_build_object(k,v);end if;
 end loop;
 if clean='{}'::jsonb then raise exception 'Tidak ada perubahan data';end if;
 if exists(select 1 from public.bms_profile_requests where member_id=mid and status='Menunggu') then raise exception 'Permintaan sebelumnya masih menunggu keputusan';end if;
 insert into public.bms_profile_requests(member_id,requested_by,before_values,changes,reason) values(mid,auth.uid(),beforevals,clean,reason) returning id into rid;
 insert into public.audit_log(actor,record_id,kind,action) values(auth.uid(),rid,'member_profile_request','REQUEST');
 return rid;
end $$;
create or replace function public.bms_profile_requests_v21() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r text=public.current_bms_role(); mid uuid;
begin
 if r='bala' then mid=public.bms_own_member();if mid is null then return '[]'::jsonb;end if;
 elsif r is distinct from 'admin' then raise exception 'Akses ditolak';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'member_id',q.member_id,'title',m.title,'before',q.before_values,'changes',q.changes,'reason',q.reason,'status',q.status,'created_at',q.created_at,'resolved_at',q.resolved_at,'response',q.response) order by q.created_at desc),'[]'::jsonb)
 from public.bms_profile_requests q join public.records m on m.id=q.member_id where r='admin' or q.member_id=mid);
end $$;
create or replace function public.bms_review_profile_v21(p_id uuid,p_approve boolean,p_response text) returns void language plpgsql security definer set search_path='' as $$
declare q public.bms_profile_requests%rowtype; r public.records%rowtype; currentvals jsonb; k text; note text=btrim(coalesce(p_response,''));
begin
 if public.current_bms_role() is distinct from 'admin' then raise exception 'Akses ditolak';end if;
 if p_approve is null or length(note)>1000 or (not p_approve and note='') then raise exception 'Isi alasan penolakan atau catatan yang valid';end if;
 select * into q from public.bms_profile_requests where id=p_id;
 if not found then raise exception 'Permintaan tidak ditemukan';end if;
 select * into r from public.records where id=q.member_id and kind='member' for update;
 select * into q from public.bms_profile_requests where id=p_id for update;
 if q.status<>'Menunggu' then raise exception 'Permintaan sudah diputuskan';end if;
 if p_approve then
  if r.status<>'Aktif' then raise exception 'Keanggotaan tidak aktif';end if;
  currentvals=jsonb_build_object('title',r.title,'contact',coalesce(r.data->>'contact',''),'domicile',coalesce(r.data->>'domicile',''),'email',coalesce(r.data->>'email',''));
  for k in select jsonb_object_keys(q.changes) loop
   if currentvals->>k is distinct from q.before_values->>k then raise exception 'Data telah berubah setelah permintaan. Tolak dan minta pengajuan baru agar tidak menimpa data terbaru.';end if;
  end loop;
  update public.records set title=coalesce(q.changes->>'title',title),data=data||(q.changes-'title') where id=r.id;
 end if;
 update public.bms_profile_requests set status=case when p_approve then 'Disetujui' else 'Ditolak' end,resolved_at=now(),resolved_by=auth.uid(),response=note where id=q.id;
 insert into public.audit_log(actor,record_id,kind,action) values(auth.uid(),q.id,'member_profile_request',case when p_approve then 'APPROVE' else 'REJECT' end);
end $$;
-- Revoke default PUBLIC execute and grant only what each flow needs.
revoke all on function public.bms_portal_config_v21(),public.bms_set_invites_v21(boolean),public.bms_invite_directory_v21(),public.bms_create_invite_v21(uuid,text),public.bms_revoke_invite_v21(uuid),public.bms_invite_check_v21(text,text),public.bms_redeem_invite_v21(text),public.bms_portal_snapshot_v21(),public.bms_complaint_recipient_v21(),public.bms_request_profile_v21(jsonb,text),public.bms_profile_requests_v21(),public.bms_review_profile_v21(uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.bms_invite_check_v21(text,text),public.bms_portal_config_v21() to anon,authenticated;
grant execute on function public.bms_set_invites_v21(boolean),public.bms_invite_directory_v21(),public.bms_create_invite_v21(uuid,text),public.bms_revoke_invite_v21(uuid),public.bms_redeem_invite_v21(text),public.bms_portal_snapshot_v21(),public.bms_request_profile_v21(jsonb,text),public.bms_profile_requests_v21(),public.bms_review_profile_v21(uuid,boolean,text) to authenticated;

-- Tautkan data pengurus yang diimpor tanpa menyatakan otomatis lolos AD/ART.
create or replace function public.bms_board_member_v21(p_board uuid,p_member uuid,p_contact text,p_domicile text,p_email text) returns uuid language plpgsql security definer set search_path='' as $$
declare b public.records%rowtype; m public.records%rowtype; mid uuid; c text=btrim(coalesce(p_contact,'')); d text=btrim(coalesce(p_domicile,'')); e text=lower(btrim(coalesce(p_email,'')));
begin
 if public.current_bms_role() is distinct from 'admin' then raise exception 'Akses Admin utama diperlukan';end if;
 perform pg_advisory_xact_lock(210021);
 select * into b from public.records where id=p_board and kind='board' for update;
 if not found then raise exception 'Data pengurus tidak ditemukan';end if;
 if b.member_ref is not null then raise exception 'Pengurus sudah terhubung. Periksa data keanggotaan.';end if;
 if p_member is not null then
  select * into m from public.records where id=p_member and kind='member' for update;
  if not found then raise exception 'Data Bala tidak ditemukan';end if;
  mid=m.id;
 else
  if length(c) not between 1 and 100 or length(d) not between 1 and 200 or length(e)>200 or (e<>'' and e !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') then raise exception 'Lengkapi kontak, domisili dan email yang valid (opsional)';end if;
  if exists(select 1 from public.records x where x.kind='member' and (lower(btrim(x.title))=lower(btrim(b.title)) or (regexp_replace(c,'[^0-9]','','g')<>'' and regexp_replace(coalesce(x.data->>'contact',''),'[^0-9]','','g')=regexp_replace(c,'[^0-9]','','g')) or (e<>'' and lower(btrim(coalesce(x.data->>'email','')))=e))) then raise exception 'Ada kemungkinan data Bala yang sama. Periksa dan pilih data yang sudah ada.';end if;
  insert into public.records(kind,title,status,data) values('member',b.title,'Menunggu verifikasi',jsonb_build_object('contact',c,'domicile',d,'email',e,'description','Input dibantu dari kepengurusan. Verifikasi persyaratan AD/ART sebelum aktivasi.')) returning id into mid;
 end if;
 update public.records set data=data||jsonb_build_object('memberId',mid::text) where id=b.id;
 insert into public.audit_log(actor,record_id,kind,action) values(auth.uid(),b.id,'board_member_link','LINK');
 return mid;
end $$;
revoke all on function public.bms_board_member_v21(uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.bms_board_member_v21(uuid,uuid,text,text,text) to authenticated;
commit;
