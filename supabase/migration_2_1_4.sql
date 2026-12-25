-- SI-BMS 2.1.4. Jalankan setelah migration_2_1_2.sql. Cadangkan database.
-- Akun Auth lama, anggota, KTA, QR, nomor dan riwayat dipertahankan.
begin;
create table if not exists public.bms_bala_password_state (
 user_id uuid primary key references auth.users(id) on delete cascade,
 must_change boolean not null default true,
 operation uuid,
 operation_at timestamptz,
 min_token_iat bigint not null default 0
);
alter table public.bms_bala_password_state enable row level security;
revoke all on public.bms_bala_password_state from public,anon,authenticated;
-- Jeda dan cabut undangan lama sekali; jangan izinkan jalur signup lama.
update public.bms_portal_config set invitations_enabled=false where id=1;
update public.bms_member_invites set revoked_at=now() where revoked_at is null and redeemed_at is null;
revoke execute on function public.bms_set_invites_v21(boolean),public.bms_create_invite_v21(uuid,text),public.bms_redeem_invite_v21(text),public.bms_invite_check_v21(text,text) from public,anon,authenticated;

-- Read-side gate: kata sandi sementara hanya boleh dipakai membuka form ganti password.
create or replace function public.bms_own_member() returns uuid language sql stable security definer set search_path='' as $$
 select u.member_id from public.app_users u
 join public.records r on r.id=u.member_id and r.kind='member' and r.status='Aktif'
 left join public.bms_bala_password_state ps on ps.user_id=u.user_id
 where u.user_id=auth.uid() and
 (u.role<>'bala' or ps.user_id is null or (not ps.must_change and
 coalesce((auth.jwt()->>'iat')::bigint,0)>=ps.min_token_iat))
$$;
-- Directories deliberately contain no credentials, email login, QR or contact.
create or replace function public.bms_bala_directory_v214() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if public.current_bms_role() is distinct from 'admin' then raise exception 'Akses Admin Utama diperlukan';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('member_id',r.id,'title',r.title,'number',r.member_number,
 'status',r.status,'account_linked',coalesce(u.role='bala',false),'account_conflict',u.user_id is not null and u.role<>'bala',
 'must_change',coalesce(ps.must_change,false)) order by r.member_number nulls last,r.title),'[]'::jsonb)
 from public.records r left join public.app_users u on u.member_id=r.id
 left join public.bms_bala_password_state ps on ps.user_id=u.user_id where r.kind='member');
end $$;
create or replace function public.bms_bala_password_status_v214() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if public.current_bms_role() is distinct from 'bala' then raise exception 'Akses Bala diperlukan';end if;
 return (select jsonb_build_object('active',r.status='Aktif','must_change',coalesce(ps.must_change,false),
 'stale_session',coalesce((auth.jwt()->>'iat')::bigint,0)<coalesce(ps.min_token_iat,0))
 from public.app_users u join public.records r on r.id=u.member_id and r.kind='member'
 left join public.bms_bala_password_state ps on ps.user_id=u.user_id where u.user_id=auth.uid());
end $$;
-- These functions are not callable by browser users. Actor UUID is obtained
-- by Pages Function from verified Auth user token, not from request payload.
create or replace function public.bms_bala_target_v214(p_actor uuid,p_member uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select 1 from public.app_users where user_id=p_actor and role='admin') then raise exception 'Akses ditolak';end if;
 return (select jsonb_build_object('member_id',r.id,'number',r.member_number,'user_id',u.user_id,'role',u.role)
 from public.records r left join public.app_users u on u.member_id=r.id
 where r.id=p_member and r.kind='member' and r.status='Aktif' and r.member_number is not null);
end $$;
create or replace function public.bms_bala_link_v214(p_actor uuid,p_member uuid,p_user uuid) returns void language plpgsql security definer set search_path='' as $$
declare r public.records%rowtype;
begin
 if not exists(select 1 from public.app_users where user_id=p_actor and role='admin') then raise exception 'Akses ditolak';end if;
 select * into r from public.records where id=p_member and kind='member' for update;
 if not found or r.status<>'Aktif' or r.member_number is null then raise exception 'Bala aktif bernomor diperlukan';end if;
 if exists(select 1 from public.app_users where member_id=p_member or user_id=p_user) then raise exception 'Akun sudah terhubung';end if;
 if not exists(select 1 from auth.users where id=p_user and email_confirmed_at is not null and email like 'bala.%@si-bms.example.com') then raise exception 'Akun internal tidak valid';end if;
 insert into public.app_users(user_id,role,member_id) values(p_user,'bala',p_member);
 insert into public.bms_bala_password_state(user_id,must_change) values(p_user,true);
 insert into public.audit_log(actor,record_id,kind,action) values(p_actor,p_member,'member_account','CREATE_ACCOUNT');
end $$;
create or replace function public.bms_bala_login_target_v214(p_number text) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('user_id',u.user_id,'email',a.email)
 from public.records r join public.app_users u on u.member_id=r.id and u.role='bala'
 join auth.users a on a.id=u.user_id where r.kind='member' and r.status='Aktif' and r.member_number=p_number
$$;
-- Per-IP login throttling; only hashed key, no raw IP. Window is UTC 10 min.
create table if not exists public.bms_bala_login_limit(key text primary key, bucket bigint not null, attempts int not null);
alter table public.bms_bala_login_limit enable row level security;
revoke all on public.bms_bala_login_limit from public,anon,authenticated;
create or replace function public.bms_bala_login_limit_v214(p_key text) returns boolean language plpgsql security definer set search_path='' as $$
declare b bigint=floor(extract(epoch from now())/600); n int;
begin
 if p_key is null or p_key !~ '^[a-f0-9]{64}$' then return false;end if;
 delete from public.bms_bala_login_limit where bucket<b-2;
 insert into public.bms_bala_login_limit(key,bucket,attempts) values(p_key,b,1)
 on conflict(key) do update set attempts=case when public.bms_bala_login_limit.bucket=b then public.bms_bala_login_limit.attempts+1 else 1 end,bucket=b returning attempts into n;
 return n<=25;
end $$;
-- Begin password operation; lock at DB boundary, fail closed on interrupted update.
-- p_self=true only for a verified member who has reauthenticated old password.
create or replace function public.bms_bala_begin_password_v214(p_actor uuid,p_member uuid,p_self boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare u public.app_users%rowtype; r public.records%rowtype; ps public.bms_bala_password_state%rowtype; op uuid=gen_random_uuid(); em text;
begin
 if p_self then
  select * into u from public.app_users where user_id=p_actor and role='bala';
 else
  if not exists(select 1 from public.app_users where user_id=p_actor and role='admin') then raise exception 'Akses ditolak';end if;
  select * into u from public.app_users where member_id=p_member and role='bala';
 end if;
 if u.user_id is null then raise exception 'Akun Bala tidak tersedia';end if;
 select * into r from public.records where id=u.member_id and kind='member' for update;
 if not found or r.status<>'Aktif' then raise exception 'Bala tidak aktif';end if;
 -- Ensure the target was not reassigned since lookup.
 if not exists(select 1 from public.app_users where user_id=u.user_id and role='bala' and member_id=r.id) then raise exception 'Relasi akun berubah';end if;
 select email into em from auth.users where id=u.user_id;
 if em is null then raise exception 'Akun tidak tersedia';end if;
 insert into public.bms_bala_password_state(user_id,must_change) values(u.user_id,true) on conflict do nothing;
 select * into ps from public.bms_bala_password_state where user_id=u.user_id for update;
 if ps.operation is not null and ps.operation_at>now()-interval '5 minutes' then raise exception 'Perubahan sedang diproses; coba lagi nanti';end if;
 update public.bms_bala_password_state set must_change=true,operation=op,operation_at=now() where user_id=u.user_id;
 insert into public.audit_log(actor,record_id,kind,action) values(p_actor,r.id,'member_account',case when p_self then 'BEGIN_CHANGE_PASSWORD' else 'BEGIN_RESET_PASSWORD' end);
 return jsonb_build_object('user_id',u.user_id,'email',em,'operation',op);
end $$;
create or replace function public.bms_bala_finish_password_v214(p_user uuid,p_operation uuid,p_success boolean,p_self boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 update public.bms_bala_password_state set operation=null,operation_at=null,
 must_change=not (p_success and p_self),
 min_token_iat=case when p_success and p_self then floor(extract(epoch from clock_timestamp()))::bigint+1 else min_token_iat end
 where user_id=p_user and operation=p_operation;
 if not found then raise exception 'Operasi kata sandi tidak sesuai';end if;
end $$;
revoke all on function public.bms_bala_directory_v214(),public.bms_bala_password_status_v214(),public.bms_bala_target_v214(uuid,uuid),public.bms_bala_link_v214(uuid,uuid,uuid),public.bms_bala_login_target_v214(text),public.bms_bala_login_limit_v214(text),public.bms_bala_begin_password_v214(uuid,uuid,boolean),public.bms_bala_finish_password_v214(uuid,uuid,boolean,boolean) from public,anon,authenticated;
grant execute on function public.bms_bala_directory_v214(),public.bms_bala_password_status_v214() to authenticated;
grant execute on function public.bms_bala_target_v214(uuid,uuid),public.bms_bala_link_v214(uuid,uuid,uuid),public.bms_bala_login_target_v214(text),public.bms_bala_login_limit_v214(text),public.bms_bala_begin_password_v214(uuid,uuid,boolean),public.bms_bala_finish_password_v214(uuid,uuid,boolean,boolean) to service_role;
commit;
