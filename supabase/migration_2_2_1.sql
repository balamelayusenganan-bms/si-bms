-- SI-BMS 2.2.1: arsip duplikasi. Setelah migration_2_2_0.sql.
-- Tidak menggabungkan/menghapus data; tidak menerbitkan KTA baru.
begin;
create table if not exists public.bms_member_duplicates (
 duplicate_id uuid primary key references public.records(id) on delete restrict,
 canonical_id uuid not null references public.records(id) on delete restrict,
 reason text not null check(length(btrim(reason)) between 1 and 2000),
 archived_at timestamptz not null default now(),
 archived_by uuid,
 check(duplicate_id<>canonical_id)
);
alter table public.bms_member_duplicates enable row level security;
revoke all on public.bms_member_duplicates from public,anon,authenticated;
-- Append-only archive/restore history, even when the previous application was already rejected.
create table if not exists public.bms_member_duplicate_events (
 id uuid primary key default gen_random_uuid(),
 duplicate_id uuid not null references public.records(id) on delete restrict,
 canonical_id uuid not null references public.records(id) on delete restrict,
 action text not null check(action in ('ARSIP','PULIHKAN')),
 reason text not null, actor uuid, created_at timestamptz not null default now()
);
alter table public.bms_member_duplicate_events enable row level security;
revoke all on public.bms_member_duplicate_events from public,anon,authenticated;
-- Only an explicitly confirmed, never-numbered application can be archived.
create or replace function public.bms_archive_duplicate_v221(p_duplicate uuid,p_canonical uuid,p_reason text) returns uuid
language plpgsql security definer set search_path='' as $$
declare d public.records%rowtype; c public.records%rowtype; reason_value text=btrim(coalesce(p_reason,''));
begin
 if public.current_bms_role() is distinct from 'admin' then raise exception 'Akses Admin Utama diperlukan';end if;
 if p_duplicate is null or p_canonical is null or p_duplicate=p_canonical or length(reason_value) not between 1 and 2000 then raise exception 'Pilih dua data berbeda dan isi alasan';end if;
 -- Lock in a consistent order so activation and archiving cannot race.
 perform 1 from public.records where id in (p_duplicate,p_canonical) order by id for update;
 select * into d from public.records where id=p_duplicate;
 select * into c from public.records where id=p_canonical;
 if d.id is null or d.kind<>'member' or d.status not in ('Menunggu verifikasi','Ditolak') or d.member_number is not null or d.verification_token is not null then raise exception 'Hanya pengajuan yang belum pernah bernomor dan belum aktif dapat diarsipkan';end if;
 if c.id is null or c.kind<>'member' or c.status<>'Aktif' or c.member_number is null then raise exception 'Data utama harus Bala aktif bernomor';end if;
 if exists(select 1 from public.bms_member_duplicates where duplicate_id=p_duplicate) then raise exception 'Pengajuan sudah diarsipkan';end if;
 if exists(select 1 from public.app_users where member_id=p_duplicate) or exists(select 1 from public.records where member_ref=p_duplicate and kind<>'member_event') then raise exception 'Pengajuan sudah terhubung dengan akun atau rekaman organisasi. Tinjau relasi sebelum mengarsipkan.';end if;
 -- The existing status history trigger records the rejection. Separate relation preserves identity of canonical record and audit.
 update public.records set status='Ditolak',
 data=data||jsonb_build_object('verificationNote',left('Pendaftaran duplikat; data utama '||c.member_number||'. '||reason_value,2000))
 where id=p_duplicate;
 insert into public.bms_member_duplicates(duplicate_id,canonical_id,reason,archived_by) values(p_duplicate,p_canonical,reason_value,auth.uid());
 insert into public.bms_member_duplicate_events(duplicate_id,canonical_id,action,reason,actor) values(p_duplicate,p_canonical,'ARSIP',reason_value,auth.uid());
 insert into public.audit_log(actor,record_id,kind,action) values(auth.uid(),p_duplicate,'member_duplicate','ARCHIVE');
 return p_duplicate;
end $$;
-- A classified archive cannot be silently edited or reactivated via generic forms.
create or replace function public.bms_protect_duplicate_v221() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if old.kind='member' and exists(select 1 from public.bms_member_duplicates where duplicate_id=old.id) and
 (new.status is distinct from old.status or new.title is distinct from old.title or new.data is distinct from old.data or new.member_number is distinct from old.member_number or new.verification_token is distinct from old.verification_token)
 then raise exception 'Pengajuan telah diarsipkan sebagai duplikat. Gunakan Pulihkan pengajuan jika penandaan keliru.';end if;
 return new;
end $$;
drop trigger if exists aa_bms_protect_duplicate_v221 on public.records;
create trigger aa_bms_protect_duplicate_v221 before update on public.records for each row execute function public.bms_protect_duplicate_v221();
-- Mistakes can be corrected; restore only to pending, never to active.
create or replace function public.bms_restore_duplicate_v221(p_duplicate uuid,p_reason text) returns uuid
language plpgsql security definer set search_path='' as $$
declare d public.bms_member_duplicates%rowtype; reason_value text=btrim(coalesce(p_reason,''));
begin
 if public.current_bms_role() is distinct from 'admin' then raise exception 'Akses Admin Utama diperlukan';end if;
 if length(reason_value) not between 1 and 2000 then raise exception 'Alasan pemulihan wajib';end if;
 perform 1 from public.records where id=p_duplicate and kind='member' and status='Ditolak' and member_number is null for update;
 if not found then raise exception 'Arsip pengajuan tidak ditemukan';end if;
 delete from public.bms_member_duplicates where duplicate_id=p_duplicate returning * into d;
 if not found then raise exception 'Pengajuan bukan arsip duplikat';end if;
 update public.records set status='Menunggu verifikasi',data=data||jsonb_build_object('verificationNote',left('Pemulihan arsip duplikat dari data utama '||d.canonical_id::text||'. Alasan: '||reason_value,2000)) where id=p_duplicate;
 insert into public.bms_member_duplicate_events(duplicate_id,canonical_id,action,reason,actor) values(p_duplicate,d.canonical_id,'PULIHKAN',reason_value,auth.uid());
 insert into public.audit_log(actor,record_id,kind,action) values(auth.uid(),p_duplicate,'member_duplicate','RESTORE');
 return p_duplicate;
end $$;
create or replace function public.bms_duplicate_list_v221() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if public.current_bms_role() is distinct from 'admin' then raise exception 'Akses Admin Utama diperlukan';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('duplicate_id',d.duplicate_id,'canonical_id',d.canonical_id,'duplicate_title',a.title,'canonical_title',c.title,'canonical_number',c.member_number,'canonical_status',c.status,'reason',d.reason,'archived_at',d.archived_at) order by d.archived_at desc),'[]'::jsonb) from public.bms_member_duplicates d join public.records a on a.id=d.duplicate_id join public.records c on c.id=d.canonical_id);
end $$;
-- Prevent new organizational links to archived applications, including a concurrent archive.
create or replace function public.bms_block_duplicate_ref_v221() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.member_ref is not null and new.kind not in ('member_event') then
  perform 1 from public.records where id=new.member_ref for key share;
  if exists(select 1 from public.bms_member_duplicates where duplicate_id=new.member_ref) then raise exception 'Referensi mengarah ke arsip duplikat; pilih data Bala utama';end if;
 end if;
 return new;
end $$;
drop trigger if exists zzz_bms_block_duplicate_ref_v221 on public.records;
create trigger zzz_bms_block_duplicate_ref_v221 before insert or update on public.records for each row execute function public.bms_block_duplicate_ref_v221();
create or replace function public.bms_duplicate_history_v221() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if public.current_bms_role() is distinct from 'admin' then raise exception 'Akses Admin Utama diperlukan';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'duplicate_title',a.title,'canonical_title',c.title,'canonical_number',c.member_number,'action',e.action,'reason',e.reason,'created_at',e.created_at) order by e.created_at desc),'[]'::jsonb) from public.bms_member_duplicate_events e join public.records a on a.id=e.duplicate_id join public.records c on c.id=e.canonical_id);
end $$;
revoke all on function public.bms_block_duplicate_ref_v221(),public.bms_duplicate_history_v221() from public,anon,authenticated;
grant execute on function public.bms_duplicate_history_v221() to authenticated;
revoke all on function public.bms_archive_duplicate_v221(uuid,uuid,text),public.bms_restore_duplicate_v221(uuid,text),public.bms_duplicate_list_v221(),public.bms_protect_duplicate_v221() from public,anon,authenticated;
grant execute on function public.bms_archive_duplicate_v221(uuid,uuid,text),public.bms_restore_duplicate_v221(uuid,text),public.bms_duplicate_list_v221() to authenticated;
commit;
