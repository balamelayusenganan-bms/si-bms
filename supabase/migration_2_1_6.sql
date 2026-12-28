-- SI-BMS 2.1.6: akses sosialisasi terpisah dari Auth pribadi.
-- Jalankan setelah migration_2_1_4.sql. Data, akun, QR dan nomor anggota dipertahankan.
begin;

-- Verifier HMAC dibuat oleh Pages Function dengan secret server (tidak pernah disimpan plaintext).
-- Tidak ada app_users/Auth session untuk akses sosialisasi. Tidak mempunyai hak RLS anggota.
create table if not exists public.bms_bala_social_access (
 member_id uuid primary key references public.records(id) on delete cascade,
 verifier text not null check(verifier ~ '^[a-f0-9]{64}$'),
 issued_at timestamptz not null default now(),
 last_login_at timestamptz,
 revoked_at timestamptz
);
alter table public.bms_bala_social_access enable row level security;
revoke all on public.bms_bala_social_access from public,anon,authenticated;
create or replace function public.bms_bala_directory_v216() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if public.current_bms_role() is distinct from 'admin' then raise exception 'Akses Admin Utama diperlukan';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('member_id',r.id,'title',r.title,'number',r.member_number,
 'status',r.status,'account_linked',coalesce(u.role='bala',false),'account_conflict',u.user_id is not null and u.role<>'bala',
 'must_change',coalesce(ps.must_change,false),
 'social_enabled',s.member_id is not null and s.revoked_at is null and (u.user_id is null or u.role='bala'),
 'social_last_login_at',s.last_login_at) order by r.member_number nulls last,r.title),'[]'::jsonb)
 from public.records r left join public.app_users u on u.member_id=r.id
 left join public.bms_bala_password_state ps on ps.user_id=u.user_id
 left join public.bms_bala_social_access s on s.member_id=r.id where r.kind='member');
end $$;

create or replace function public.bms_bala_social_issue_v216(p_actor uuid,p_member uuid,p_number text,p_verifier text)
returns void language plpgsql security definer set search_path='' as $$
declare r public.records%rowtype;
begin
 if not exists(select 1 from public.app_users where user_id=p_actor and role='admin') then raise exception 'Akses ditolak';end if;
 if p_verifier is null or p_verifier !~ '^[a-f0-9]{64}$' then raise exception 'Verifier tidak valid';end if;
 select * into r from public.records where id=p_member and kind='member' for update;
 if not found or r.status<>'Aktif' or r.member_number is null or r.member_number is distinct from p_number then raise exception 'Bala aktif bernomor diperlukan';end if;
 if exists(select 1 from public.app_users where member_id=p_member and role<>'bala') then raise exception 'Akun peran lain tidak boleh memakai akses bersama';end if;
 insert into public.bms_bala_social_access(member_id,verifier) values(p_member,p_verifier)
 on conflict(member_id) do update set verifier=excluded.verifier,issued_at=now(),revoked_at=null;
 insert into public.audit_log(actor,record_id,kind,action) values(p_actor,p_member,'member_account','ISSUE_SOCIAL_ACCESS');
end $$;

create or replace function public.bms_bala_social_login_v216(p_number text,p_verifier text)
returns boolean language plpgsql security definer set search_path='' as $$
declare mid uuid;
begin
 -- Deliberately returns only a boolean, never user id, token, profile or QR.
 select r.id into mid from public.records r where r.kind='member' and r.status='Aktif' and r.member_number=p_number for update;
 if mid is null or exists(select 1 from public.app_users where member_id=mid and role<>'bala') then return false;end if;
 update public.bms_bala_social_access set last_login_at=now()
 where member_id=mid and revoked_at is null and verifier=p_verifier;
 return found;
end $$;

-- Revoke only social access; no removal of membership or personal accounts.
create or replace function public.bms_bala_social_revoke_v216(p_actor uuid,p_member uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.app_users where user_id=p_actor and role='admin') then raise exception 'Akses ditolak';end if;
 perform 1 from public.records where id=p_member and kind='member' for update;
 update public.bms_bala_social_access set revoked_at=now() where member_id=p_member and revoked_at is null;
 if found then insert into public.audit_log(actor,record_id,kind,action) values(p_actor,p_member,'member_account','REVOKE_SOCIAL_ACCESS');end if;
end $$;

-- Guard: never promote using the same password as the member's last shared access.
create or replace function public.bms_bala_private_password_ok_v216(p_actor uuid,p_member uuid,p_verifier text)
returns boolean language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select 1 from public.app_users where user_id=p_actor and role='admin') then raise exception 'Akses ditolak';end if;
 return not exists(select 1 from public.bms_bala_social_access where member_id=p_member and verifier=p_verifier);
end $$;

-- Private accounts are created only after admin independently verifies the recipient
-- and privately distributes a unique password. The shared verifier never issues Auth tokens.
create or replace function public.bms_bala_link_v216(p_actor uuid,p_member uuid,p_user uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 perform public.bms_bala_link_v214(p_actor,p_member,p_user);
 update public.bms_bala_password_state set must_change=false where user_id=p_user;
 update public.bms_bala_social_access set revoked_at=now() where member_id=p_member and revoked_at is null;
end $$;

-- Private reset succeeds without forcing a password change because admin securely
-- distributes a new unique password. The old JWT cannot read private records.
create or replace function public.bms_bala_finish_password_v216(p_user uuid,p_operation uuid,p_success boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 update public.bms_bala_password_state set operation=null,operation_at=null,
 must_change=not p_success,
 min_token_iat=case when p_success then floor(extract(epoch from clock_timestamp()))::bigint+1 else min_token_iat end
 where user_id=p_user and operation=p_operation;
 if not found then raise exception 'Operasi kata sandi tidak sesuai';end if;
end $$;

revoke all on function public.bms_bala_directory_v216(),public.bms_bala_social_issue_v216(uuid,uuid,text,text),public.bms_bala_social_login_v216(text,text),public.bms_bala_social_revoke_v216(uuid,uuid),public.bms_bala_private_password_ok_v216(uuid,uuid,text),public.bms_bala_link_v216(uuid,uuid,uuid),public.bms_bala_finish_password_v216(uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.bms_bala_directory_v216() to authenticated;
grant execute on function public.bms_bala_social_issue_v216(uuid,uuid,text,text),public.bms_bala_social_login_v216(text,text),public.bms_bala_social_revoke_v216(uuid,uuid),public.bms_bala_private_password_ok_v216(uuid,uuid,text),public.bms_bala_link_v216(uuid,uuid,uuid),public.bms_bala_finish_password_v216(uuid,uuid,boolean) to service_role;
commit;
