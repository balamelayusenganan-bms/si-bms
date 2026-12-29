-- SI-BMS 2.2.4 — jabatan/bidang pada ID card Bala.
-- Aditif setelah migration_2_2_2.sql. Tidak mengubah records, akun, RLS lama atau foto.
begin;
-- Data minimum untuk akun pribadi sendiri, bukan akses daftar pengurus.
-- Gunakan relasi member_ref dan gate akun aktif/JWT dari bms_own_member().
create or replace function public.bms_own_card_offices_v224()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare mid uuid; m public.records%rowtype;
 day text=to_char(current_timestamp at time zone 'Asia/Pontianak','YYYY-MM-DD');
begin
 if public.current_bms_role() is distinct from 'bala' then raise exception 'Akses akun pribadi Bala diperlukan'; end if;
 mid=public.bms_own_member();
 if mid is null then raise exception 'Sesi atau keanggotaan tidak aktif'; end if;
 select * into m from public.records where id=mid and kind='member' and status='Aktif' and member_number is not null and verification_token is not null;
 if not found then raise exception 'Bala belum memiliki KTA aktif'; end if;
 return (
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',b.id,'position',btrim(b.data->>'position'),
    'bidang',coalesce(btrim(b.data->>'bidang'),''),
    'unitName',coalesce(u.title,''),
    'start',coalesce(b.data->>'start',''),'end',coalesce(b.data->>'end','')
  ) order by case when b.unit_id is not null and b.unit_id=m.unit_id then 0 else 1 end,
       coalesce(b.data->>'start','') desc,b.id),'[]'::jsonb)
  from public.records b
  left join public.records u on u.id=b.unit_id and u.kind='unit'
  where b.kind='board' and b.status='Aktif' and b.member_ref=mid
    and length(btrim(coalesce(b.data->>'position','')))>0
    and (coalesce(b.data->>'start','')='' or b.data->>'start'<=day)
    and (coalesce(b.data->>'end','')='' or b.data->>'end'>=day)
 );
end $$;
revoke all on function public.bms_own_card_offices_v224() from public,anon,authenticated;
grant execute on function public.bms_own_card_offices_v224() to authenticated;
commit;
