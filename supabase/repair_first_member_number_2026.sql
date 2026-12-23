-- OPSIONAL, KOREKSI AWAL SAJA. Jalankan setelah migration_2_1_2.sql.
-- Gunakan hanya bila pengurus telah memastikan 000001 dan 000002 TIDAK PERNAH
-- dipakai sebagai nomor sah, dan kartu 000003 lama dapat ditarik/dicetak ulang.
-- Data anggota, id, QR, relasi kepengurusan dan akun TIDAK diubah.
-- Jika kondisi data berubah atau ada arsip dokumen, berhenti. Jangan memaksa reset.
begin;
lock table public.records in access exclusive mode;
lock table public.document_outputs in share row exclusive mode;
lock table public.audit_log in share row exclusive mode;
do $$
declare target uuid; old_token uuid; n bigint; old_num text:='BMS-2026-000003'; new_num text:='BMS-2026-000001';
begin
 if not exists(select 1 from public.bms_member_counter_v212 where id=1) then
  raise exception 'Jalankan migrasi 2.1.2 dahulu';
 end if;
 if (select count(*) from public.records where kind='member' and member_number is not null)<>1 then
  raise exception 'Koreksi batal: terdapat lebih dari satu atau belum ada nomor anggota';
 end if;
 select id,verification_token into target,old_token from public.records
 where kind='member' and status='Aktif' and member_number=old_num;
 if not found or old_token is null then
  raise exception 'Koreksi batal: nomor/status/QR tidak sesuai hasil pemeriksaan';
 end if;
 if exists(select 1 from public.audit_log where kind='member' and (upper(action)='DELETE' or action like 'KOREKSI_NOMOR:%')) then
  raise exception 'Koreksi batal: terdapat riwayat hapus/koreksi anggota. Tinjau manual.';
 end if;
 if exists(select 1 from public.document_outputs where source_id=target or snapshot::text like '%'||old_num||'%' or snapshot::text like '%'||new_num||'%' or snapshot::text like '%BMS-2026-000002%') then
  raise exception 'Koreksi batal: terdapat dokumen tersimpan terkait penomoran. Tinjau manual.';
 end if;
 select last_number into n from public.bms_member_counter_v212 where id=1 for update;
 if n<3 then raise exception 'Koreksi batal: penghitung tidak sesuai'; end if;
 -- Trigger identitas normal menolak pengubahan nomor oleh aplikasi.
 -- Pengecualian SQL Editor ini hanya berlaku dalam transaksi dan dengan lock eksklusif.
 alter table public.records disable trigger records_prepare;
 update public.records set member_number=new_num,updated_at=now() where id=target;
 alter table public.records enable trigger records_prepare;
 if not exists(select 1 from public.records where id=target and member_number=new_num and status='Aktif' and verification_token=old_token)
 then raise exception 'Koreksi batal: pemeriksaan akhir tidak sesuai'; end if;
 update public.bms_member_counter_v212 set last_number=1 where id=1;
 insert into public.audit_log(actor,record_id,kind,action)
 values(auth.uid(),target,'member','KOREKSI_NOMOR:'||old_num||' -> '||new_num);
end $$;
commit;
-- Hasil pasca koreksi (tanpa nama/kontak/token).
select member_number,status from public.records where kind='member' and member_number is not null order by member_number;
