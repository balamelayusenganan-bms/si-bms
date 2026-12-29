-- SI-BMS 2.2.2: foto identitas privat. Jalankan setelah migration_2_2_1.sql.
-- Tidak mengubah data records, nomor KTA, QR, akun, atau publikasi.
begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('bms-identity-photos','bms-identity-photos',false,1048576,array['image/jpeg'])
on conflict(id) do update set public=false,file_size_limit=1048576,allowed_mime_types=array['image/jpeg'];

-- Akses hanya satu path kanonik per Bala aktif bernomor. Tidak ada public URL.
-- bms_own_member() mempertahankan gate reset/password dan JWT lama.
create or replace function public.bms_photo_allowed_v222(p_name text)
returns boolean language sql stable security definer set search_path='' as $$
 select exists (
  select 1 from public.records r
  where r.kind='member' and r.status='Aktif'
    and r.member_number is not null and r.verification_token is not null
    and r.id::text = split_part(p_name,'/',1)
    and p_name=r.id::text||'/photo.jpg'
    and (public.current_bms_role()='admin'
         or (public.current_bms_role()='bala' and public.bms_own_member()=r.id))
 )
$$;
revoke all on function public.bms_photo_allowed_v222(text) from public,anon,authenticated;
grant execute on function public.bms_photo_allowed_v222(text) to authenticated;

-- Bedakan foto belum ada dari kegagalan izin/jaringan; RPC gagal jika tidak berhak.
create or replace function public.bms_photo_exists_v222(p_member uuid)
returns boolean language plpgsql stable security definer set search_path='' as $$
declare path text=p_member::text||'/photo.jpg';
begin
 if not public.bms_photo_allowed_v222(path) then raise exception 'Foto identitas: akses ditolak atau Bala tidak aktif'; end if;
 return exists(select 1 from storage.objects o where o.bucket_id='bms-identity-photos' and o.name=path);
end $$;
revoke all on function public.bms_photo_exists_v222(uuid) from public,anon,authenticated;
grant execute on function public.bms_photo_exists_v222(uuid) to authenticated;

drop policy if exists bms_photo_read_v222 on storage.objects;
create policy bms_photo_read_v222 on storage.objects for select to authenticated
using(bucket_id='bms-identity-photos' and public.bms_photo_allowed_v222(name));
drop policy if exists bms_photo_insert_v222 on storage.objects;
create policy bms_photo_insert_v222 on storage.objects for insert to authenticated
with check(bucket_id='bms-identity-photos' and public.bms_photo_allowed_v222(name));
drop policy if exists bms_photo_update_v222 on storage.objects;
create policy bms_photo_update_v222 on storage.objects for update to authenticated
using(bucket_id='bms-identity-photos' and public.bms_photo_allowed_v222(name))
with check(bucket_id='bms-identity-photos' and public.bms_photo_allowed_v222(name));
drop policy if exists bms_photo_delete_v222 on storage.objects;
create policy bms_photo_delete_v222 on storage.objects for delete to authenticated
using(bucket_id='bms-identity-photos' and public.bms_photo_allowed_v222(name));
commit;
