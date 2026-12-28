-- SI-BMS 2.1.8 — transisi ke akun layanan pribadi.
-- Jalankan setelah migration_2_1_6.sql. Tidak mengubah anggota, nomor KTA,
-- akun Auth, password yang ada, QR, kebijakan RLS, laporan atau pengaduan.
begin;

-- New shared issuance is retired. Existing verifiers remain usable only for
-- public-only social login until each member transitions or admin revokes.
revoke execute on function public.bms_bala_social_issue_v216(uuid,uuid,text,text) from public,anon,authenticated,service_role;

-- Private change validation context, available only to the trusted server
-- after authenticating the current user, never to the browser.
create or replace function public.bms_bala_self_password_context_v218(p_actor uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('number',r.member_number,'prior_verifier',s.verifier)
 from public.app_users u
 join public.records r on r.id=u.member_id and r.kind='member' and r.status='Aktif'
 left join public.bms_bala_social_access s on s.member_id=r.id
 where u.user_id=p_actor and u.role='bala' and r.member_number is not null
$$;
revoke all on function public.bms_bala_self_password_context_v218(uuid) from public,anon,authenticated;
grant execute on function public.bms_bala_self_password_context_v218(uuid) to service_role;

-- Finalize a successful reset/change without forcing another password change.
-- Once the private credential is confirmed, retire the old shared access for
-- that member. Failure stays fail-closed; no unrelated memberships are touched.
create or replace function public.bms_bala_finish_password_v216(p_user uuid,p_operation uuid,p_success boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 update public.bms_bala_password_state set operation=null,operation_at=null,
 must_change=not p_success,
 min_token_iat=case when p_success then floor(extract(epoch from clock_timestamp()))::bigint+1 else min_token_iat end
 where user_id=p_user and operation=p_operation;
 if not found then raise exception 'Operasi kata sandi tidak sesuai';end if;
 if p_success then
   update public.bms_bala_social_access s set revoked_at=now()
   where s.revoked_at is null and exists(
     select 1 from public.app_users u where u.user_id=p_user and u.role='bala' and u.member_id=s.member_id
   );
 end if;
end $$;
revoke all on function public.bms_bala_finish_password_v216(uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.bms_bala_finish_password_v216(uuid,uuid,boolean) to service_role;

commit;
