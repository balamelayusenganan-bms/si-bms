-- SI-BMS 2.2.7: managed staff accounts. Apply only after 2.2.6.
-- Existing admin/Bala and staff roles are retained; staff member relation is separate.
begin;
create table if not exists public.bms_staff_v227(
 user_id uuid primary key references auth.users(id) on delete cascade,
 role text not null check(role in ('sekretaris','bendahara','ketua','wakil','editor','reviewer','kehormatan','pembina','pakar','koordinator')),
 bidang_code text references public.bms_bidang(code),
 linked_member_id uuid references public.records(id) on delete restrict,
 display_name text not null default '',
 enabled boolean not null default true,
 password_ready boolean not null default true,
 reset_state text not null default 'ready' check(reset_state in ('ready','pending','locked')),
 operation uuid, operation_at timestamptz,
 min_session_at timestamptz,
 updated_at timestamptz not null default clock_timestamp(),
 check((role='koordinator' and bidang_code is not null) or (role<>'koordinator' and bidang_code is null))
);
create unique index if not exists bms_staff_link_v227 on public.bms_staff_v227(linked_member_id) where linked_member_id is not null;
alter table public.bms_staff_v227 enable row level security;
revoke all on public.bms_staff_v227 from public,anon,authenticated;
insert into public.bms_staff_v227(user_id,role,bidang_code)
select user_id,role,bidang_code from public.app_users where role not in ('admin','bala') on conflict(user_id) do nothing;

-- A session has a stable session_id on refresh. After role change/reset/disable/
-- enable, only a NEW Auth session created after the cutoff may use staff rights.
-- Existing staff accounts keep their existing sessions until changed.
create or replace function public.current_bms_role() returns text language sql stable security definer set search_path='' as $$
 select u.role from public.app_users u
 left join public.bms_staff_v227 s on s.user_id=u.user_id
 where u.user_id=auth.uid() and (s.user_id is null or
 (s.enabled and s.password_ready and s.reset_state='ready' and s.role=u.role and
 (s.min_session_at is null or exists(select 1 from auth.sessions a where a.user_id=u.user_id
 and a.id::text=auth.jwt()->>'session_id' and a.created_at>=s.min_session_at))))
$$;
drop policy if exists own_role on public.app_users;
create policy own_role on public.app_users for select to authenticated using(user_id=auth.uid() and public.current_bms_role() is not null);

-- Remove inactive staff from app_users to also exclude them from legacy recipient
-- lists. Do not touch Auth identities, business records, or account history.
create or replace function public.bms_staff_sync_v227(p_user uuid) returns void language plpgsql security definer set search_path='' as $$
declare s public.bms_staff_v227%rowtype;
begin
 select * into s from public.bms_staff_v227 where user_id=p_user;
 if not found then raise exception 'Akun pengurus tidak ditemukan';end if;
 if exists(select 1 from public.app_users where user_id=p_user and role in ('admin','bala')) then raise exception 'Akun Admin/Bala dilindungi';end if;
 if s.enabled and s.password_ready and s.reset_state='ready' then
  insert into public.app_users(user_id,role,bidang_code,member_id) values(p_user,s.role,s.bidang_code,null)
   on conflict(user_id) do update set role=excluded.role,bidang_code=excluded.bidang_code,member_id=null;
 else delete from public.app_users where user_id=p_user;end if;
end $$;
create or replace function public.bms_staff_admin_v227(p_actor uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if p_actor is null or not exists(select 1 from public.app_users where user_id=p_actor and role='admin') then raise exception 'Hanya Admin Utama';end if;
end $$;
create or replace function public.bms_staff_validate_v227(p_role text,p_bidang text,p_member uuid,p_name text) returns void language plpgsql security definer set search_path='' as $$
begin
 if coalesce(p_role,'') not in ('sekretaris','bendahara','ketua','wakil','editor','reviewer','kehormatan','pembina','pakar','koordinator') then raise exception 'Peran pengurus tidak valid';end if;
 if (p_role='koordinator' and not exists(select 1 from public.bms_bidang where code=p_bidang)) or (p_role<>'koordinator' and p_bidang is not null) then raise exception 'Bidang tidak valid';end if;
 if p_member is not null and not exists(select 1 from public.records where id=p_member and kind='member' and status='Aktif') then raise exception 'Pilih Bala aktif';end if;
 if length(coalesce(p_name,''))>150 then raise exception 'Nama terlalu panjang';end if;
end $$;

create or replace function public.bms_staff_list_v227() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if public.current_bms_role() is distinct from 'admin' then raise exception 'Hanya Admin Utama';end if;
 return coalesce((select jsonb_agg(x order by x->>'role',x->>'email') from (
 select jsonb_build_object('user_id',s.user_id,'email',a.email,'role',s.role,'bidang_code',s.bidang_code,'linked_member_id',s.linked_member_id,'display_name',s.display_name,
 'enabled',s.enabled,'password_ready',s.password_ready,'reset_state',s.reset_state,'operation_at',s.operation_at,'updated_at',s.updated_at,'protected',false) x
 from public.bms_staff_v227 s join auth.users a on a.id=s.user_id
 union all
 select jsonb_build_object('user_id',u.user_id,'email',a.email,'role','admin','enabled',true,'protected',true,'display_name','Admin Utama')
 from public.app_users u join auth.users a on a.id=u.user_id where u.role='admin'
 ) q),'[]'::jsonb);
end $$;
-- Preflight exact email. Existing unassigned account may only be adopted disabled,
-- with a new password required before activation. Never adopt existing Bala/Admin.
create or replace function public.bms_staff_preflight_v227(p_actor uuid,p_email text,p_role text,p_bidang text,p_member uuid,p_name text,p_adopt boolean) returns uuid language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
 perform public.bms_staff_admin_v227(p_actor);
 perform public.bms_staff_validate_v227(p_role,p_bidang,p_member,p_name);
 if p_email is null or length(p_email)>254 or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or lower(p_email) like 'bala.%@si-bms.example.com' then raise exception 'Email pengurus tidak valid';end if;
 if p_member is not null and exists(select 1 from public.bms_staff_v227 where linked_member_id=p_member) then raise exception 'Bala sudah ditautkan ke akun pengurus lain';end if;
 select id into target from auth.users where lower(email)=lower(p_email) limit 1;
 if p_adopt then
  if target is null or exists(select 1 from public.app_users where user_id=target) or exists(select 1 from public.bms_staff_v227 where user_id=target) or exists(select 1 from public.bms_bala_password_state where user_id=target) then raise exception 'Akun Auth tidak tersedia untuk penautan';end if;
 else
  if target is not null then raise exception 'Email sudah digunakan; gunakan akun yang ada atau penautan akun lama';end if;
 end if;
 return target;
end $$;
create or replace function public.bms_staff_register_v227(p_actor uuid,p_user uuid,p_email text,p_role text,p_bidang text,p_member uuid,p_name text,p_adopt boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 perform public.bms_staff_admin_v227(p_actor);
 perform public.bms_staff_validate_v227(p_role,p_bidang,p_member,p_name);
 perform 1 from auth.users where id=p_user and lower(email)=lower(p_email) and lower(email) not like 'bala.%@si-bms.example.com' for update;
 if not found or exists(select 1 from public.app_users where user_id=p_user) or exists(select 1 from public.bms_bala_password_state where user_id=p_user) then raise exception 'Akun Auth tidak tersedia';end if;
 if not p_adopt and not exists(select 1 from auth.users where id=p_user and email_confirmed_at is not null) then raise exception 'Email belum dikonfirmasi';end if;
 insert into public.bms_staff_v227(user_id,role,bidang_code,linked_member_id,display_name,enabled,password_ready,min_session_at)
 values(p_user,p_role,p_bidang,p_member,btrim(coalesce(p_name,'')),not p_adopt,not p_adopt,clock_timestamp());
 perform public.bms_staff_sync_v227(p_user);
 insert into public.audit_log(actor,record_id,kind,action) values(p_actor,p_user,'staff_account',case when p_adopt then 'ADOPT_DISABLED' else 'CREATE_STAFF' end);
end $$;
create or replace function public.bms_staff_manage_v227(p_actor uuid,p_user uuid,p_action text,p_role text,p_bidang text,p_member uuid,p_name text) returns void language plpgsql security definer set search_path='' as $$
declare s public.bms_staff_v227%rowtype;
begin
 perform public.bms_staff_admin_v227(p_actor);
 select * into s from public.bms_staff_v227 where user_id=p_user for update;
 if not found or p_actor=p_user then raise exception 'Akun dilindungi atau tidak ditemukan';end if;
 if s.reset_state='pending' then raise exception 'Reset sedang diproses; tunggu atau ulangi reset setelah 5 menit';end if;
 if p_action='edit' then
  perform public.bms_staff_validate_v227(p_role,p_bidang,p_member,p_name);
  update public.bms_staff_v227 set role=p_role,bidang_code=p_bidang,linked_member_id=p_member,display_name=btrim(coalesce(p_name,'')),
  min_session_at=case when role is distinct from p_role or bidang_code is distinct from p_bidang then clock_timestamp() else min_session_at end,updated_at=clock_timestamp() where user_id=p_user;
 elsif p_action='disable' then
  update public.bms_staff_v227 set enabled=false,min_session_at=clock_timestamp(),updated_at=clock_timestamp() where user_id=p_user;
 elsif p_action='enable' then
  if not s.password_ready or s.reset_state<>'ready' then raise exception 'Reset password harus berhasil sebelum aktivasi';end if;
  update public.bms_staff_v227 set enabled=true,min_session_at=clock_timestamp(),updated_at=clock_timestamp() where user_id=p_user;
 else raise exception 'Tindakan tidak valid';end if;
 perform public.bms_staff_sync_v227(p_user);
 insert into public.audit_log(actor,record_id,kind,action) values(p_actor,p_user,'staff_account',upper(p_action));
end $$;
create or replace function public.bms_staff_begin_reset_v227(p_actor uuid,p_user uuid,p_self boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.bms_staff_v227%rowtype; op uuid=gen_random_uuid(); em text;
begin
 if p_self then if p_actor is distinct from p_user then raise exception 'Akses ditolak';end if;
 else perform public.bms_staff_admin_v227(p_actor);end if;
 select * into s from public.bms_staff_v227 where user_id=p_user for update;
 if not found or (p_self and (not s.enabled or s.reset_state<>'ready' or not s.password_ready)) then raise exception 'Akun pengurus tidak tersedia';end if;
 if s.reset_state='pending' and s.operation_at>clock_timestamp()-interval '5 minutes' then raise exception 'Reset masih diproses';end if;
 select email into em from auth.users where id=p_user;
 if em is null then raise exception 'Email tidak tersedia';end if;
 update public.bms_staff_v227 set reset_state='pending',operation=op,operation_at=clock_timestamp(),min_session_at=clock_timestamp(),updated_at=clock_timestamp() where user_id=p_user;
 perform public.bms_staff_sync_v227(p_user);
 insert into public.audit_log(actor,record_id,kind,action) values(p_actor,p_user,'staff_account',case when p_self then 'BEGIN_SELF_PASSWORD' else 'BEGIN_RESET' end);
 return jsonb_build_object('user_id',p_user,'email',em,'operation',op);
end $$;
create or replace function public.bms_staff_finish_reset_v227(p_actor uuid,p_user uuid,p_operation uuid,p_success boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if p_actor is distinct from p_user then perform public.bms_staff_admin_v227(p_actor);end if;
 update public.bms_staff_v227 set reset_state=case when p_success then 'ready' else 'locked' end,
 password_ready=coalesce(p_success,false),operation=null,operation_at=null,min_session_at=clock_timestamp(),updated_at=clock_timestamp()
 where user_id=p_user and operation=p_operation and reset_state='pending';
 if not found then raise exception 'Operasi reset tidak sesuai';end if;
 perform public.bms_staff_sync_v227(p_user);
 insert into public.audit_log(actor,record_id,kind,action) values(p_actor,p_user,'staff_account',case when p_success then 'PASSWORD_SUCCESS' else 'PASSWORD_LOCKED' end);
end $$;
-- Staff credential administration logs are private to Admin Utama. Preserve other audit rights.
drop policy if exists audit_read on public.audit_log;
create policy audit_read on public.audit_log for select to authenticated using(
 public.current_bms_role() in ('admin','ketua','pakar') and kind<>'internal_complaint'
 and (kind<>'staff_account' or public.current_bms_role()='admin'));
-- The legacy UUID assignment API must not bypass the new registry, protected
-- admin accounts, or separate personal Bala credentials. Use managed workflow.
create or replace function public.bms_assign_role(p_user uuid,p_role text,p_bidang text,p_member uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if public.current_bms_role() is distinct from 'admin' then raise exception 'Hanya Admin Utama';end if;
 raise exception 'Gunakan Manajemen Akun Pengurus atau Akun & layanan Bala (2.2.7).';
end $$;
revoke all on function public.bms_staff_sync_v227(uuid),public.bms_staff_admin_v227(uuid),public.bms_staff_validate_v227(text,text,uuid,text),public.bms_staff_list_v227(),public.bms_staff_preflight_v227(uuid,text,text,text,uuid,text,boolean),public.bms_staff_register_v227(uuid,uuid,text,text,text,uuid,text,boolean),public.bms_staff_manage_v227(uuid,uuid,text,text,text,uuid,text),public.bms_staff_begin_reset_v227(uuid,uuid,boolean),public.bms_staff_finish_reset_v227(uuid,uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.bms_staff_list_v227() to authenticated;
grant execute on function public.bms_staff_preflight_v227(uuid,text,text,text,uuid,text,boolean),public.bms_staff_register_v227(uuid,uuid,text,text,text,uuid,text,boolean),public.bms_staff_manage_v227(uuid,uuid,text,text,text,uuid,text),public.bms_staff_begin_reset_v227(uuid,uuid,boolean),public.bms_staff_finish_reset_v227(uuid,uuid,uuid,boolean) to service_role;
commit;
