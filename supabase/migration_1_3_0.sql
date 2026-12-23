-- SI-BMS 1.3.0 | migrasi tambahan untuk database Chapter 1–4 yang sudah terpasang.
-- Backup dahulu. Jalankan file ini sekali (bukan schema.sql). Atomik.
begin;
lock table public.records in share row exclusive mode;
create sequence if not exists public.service_seq;
create table if not exists public.service_cases (
 record_id uuid primary key references public.records(id) on delete restrict,
 number text not null unique,
 tracking_code uuid not null unique default gen_random_uuid(),
 assignee_id uuid references public.records(id) on delete restrict,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.service_events (
 id bigint generated always as identity primary key,
 record_id uuid not null references public.service_cases(record_id) on delete restrict,
 event_type text not null check(event_type in ('status','assignment','note')),
 status text not null check(status in ('Diterima','Diproses','Ditindaklanjuti','Ditutup')),
 note text not null default '' check(length(note)<=4000),
 assignee_name text not null default '' check(length(assignee_name)<=160),
 actor uuid,
 created_at timestamptz not null default now()
);
create index if not exists service_events_record_time on public.service_events(record_id,created_at desc,id desc);
alter table public.service_cases enable row level security;
alter table public.service_events enable row level security;
drop policy if exists service_cases_read on public.service_cases;
create policy service_cases_read on public.service_cases for select to authenticated using(public.current_bms_role() in ('admin','reviewer'));
drop policy if exists service_events_read on public.service_events;
create policy service_events_read on public.service_events for select to authenticated using(public.current_bms_role() in ('admin','reviewer'));
revoke all on public.service_cases,public.service_events from public,anon,authenticated;
revoke all on sequence public.service_seq,public.service_events_id_seq from public,anon,authenticated;
grant select on public.service_cases,public.service_events to authenticated;

create or replace function public.bms_service_number(p_date timestamptz) returns text language plpgsql volatile security definer set search_path='' as $$
declare n text=nextval('public.service_seq')::text;
begin return 'BMS-LAY-'||to_char(p_date at time zone 'Asia/Pontianak','YYYY')||'-'||lpad(n,greatest(6,length(n)),'0'); end $$;
revoke all on function public.bms_service_number(timestamptz) from public,anon,authenticated;
create or replace function public.bms_service_record_event() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.kind <> 'aspiration' then return new; end if;
 if TG_OP='INSERT' then
  insert into public.service_cases(record_id,number,created_at,updated_at)
   values(new.id,public.bms_service_number(new.created_at),new.created_at,now());
  insert into public.service_events(record_id,event_type,status,actor) values(new.id,'status',new.status,auth.uid());
 elsif new.status is distinct from old.status then
  update public.service_cases set updated_at=now() where record_id=new.id;
  insert into public.service_events(record_id,event_type,status,actor) values(new.id,'status',new.status,auth.uid());
 end if;
 return new;
end $$;
revoke all on function public.bms_service_record_event() from public,anon,authenticated;
-- Backfill semua pengajuan lama dengan nomor baru; tidak mengarang riwayat lama.
with inserted as (
 insert into public.service_cases(record_id,number,created_at)
 select id,public.bms_service_number(created_at),created_at
 from public.records r where kind='aspiration' and not exists(select 1 from public.service_cases c where c.record_id=r.id)
 order by created_at,id returning record_id
)
insert into public.service_events(record_id,event_type,status,note)
select i.record_id,'status',r.status,'Status awal pada saat migrasi; riwayat terdahulu tidak direkonstruksi.'
from inserted i join public.records r on r.id=i.record_id;
drop trigger if exists bms_service_record_event on public.records;
create trigger bms_service_record_event after insert or update on public.records for each row execute function public.bms_service_record_event();

-- Pengajuan publik v1.3.0: seluruh validasi dipertahankan; nomor dan kode hanya
-- dikembalikan ke pemohon dalam respons POST. RPC service_role, setelah CAPTCHA.
-- Fungsi lama submit_public tidak diubah agar deployment lama tetap berjalan.
create or replace function public.submit_service_v130(p_title text,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare clean jsonb; config jsonb; rid uuid; receipt jsonb;
begin
 if length(btrim(coalesce(p_title,''))) not between 1 and 160 or p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>15000 or p_data->>'consent' is distinct from 'Ya' then raise exception 'Data atau persetujuan tidak valid'; end if;
 select data into config from public.organization where id=1;
 if coalesce(btrim(config->>'privacy'),'')='' or config->>'aspirationOpen' is distinct from 'Ya' then raise exception 'Formulir belum dibuka'; end if;
 if coalesce(btrim(p_data->>'description'),'')='' then raise exception 'Isi aspirasi wajib diisi'; end if;
 if (p_title like '[Permohonan bantuan] %' or p_title like '[Permohonan pendampingan] %') and coalesce(btrim(p_data->>'contact'),'')='' then raise exception 'Kontak wajib diisi untuk bantuan/pendampingan';end if;
 clean=jsonb_build_object('sender',left(coalesce(p_data->>'sender',''),160),'contact',left(coalesce(p_data->>'contact',''),100),'description',left(p_data->>'description',4000));
 perform pg_advisory_xact_lock(9826412);
 if (select count(*) from public.records where kind in ('member','aspiration') and created_at>now()-interval '1 minute' and data ? 'consent_at')>=30 then raise exception 'Batas pengajuan tercapai, coba lagi'; end if;
 if exists(select 1 from public.records where kind='aspiration' and title=btrim(p_title) and data->>'contact'=clean->>'contact' and created_at>now()-interval '2 minutes') then raise exception 'Pengajuan serupa sudah diterima'; end if;
 insert into public.records(kind,title,status,data) values('aspiration',btrim(p_title),'Diterima',clean||jsonb_build_object('consent_at',now()::text)) returning id into rid;
 select jsonb_build_object('number',number,'code',tracking_code) into receipt from public.service_cases where record_id=rid;
 if receipt is null then raise exception 'Nomor pengajuan belum tersedia';end if;
 return receipt;
end $$;
revoke all on function public.submit_service_v130(text,jsonb) from public,anon,authenticated;
grant execute on function public.submit_service_v130(text,jsonb) to service_role;

-- Daftar penanggung jawab minimum untuk petugas layanan, tanpa membuka tabel pengurus.
create or replace function public.service_assignees_v130() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if coalesce(public.current_bms_role(),'') not in ('admin','reviewer') then raise exception 'Akses ditolak';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',title,'position',coalesce(data->>'position',''),'active',status='Aktif') order by title),'[]'::jsonb) from public.records where kind='board');
end $$;
-- RPC atomic: otorisasi, status, penugasan, catatan baru (append only), audit.
create or replace function public.service_update_v130(p_id uuid,p_status text,p_assignee uuid,p_note text) returns void language plpgsql security definer set search_path='' as $$
declare c public.service_cases%rowtype; r public.records%rowtype; new_name text=''; clean_note text;
begin
 if coalesce(public.current_bms_role(),'') not in ('admin','reviewer') then raise exception 'Akses ditolak';end if;
 if p_status is null or p_status not in ('Diterima','Diproses','Ditindaklanjuti','Ditutup') then raise exception 'Status tidak valid';end if;
 clean_note=btrim(coalesce(p_note,''));
 if length(clean_note)>4000 then raise exception 'Catatan terlalu panjang';end if;
 -- Selalu kunci records dahulu agar urutan lock konsisten dengan trigger status.
 select * into r from public.records where id=p_id and kind='aspiration' for update;
 if not found then raise exception 'Pengajuan tidak ditemukan';end if;
 select * into c from public.service_cases where record_id=p_id for update;
 if not found then raise exception 'Register layanan tidak ditemukan';end if;
 if p_assignee is not null then
  select title into new_name from public.records where id=p_assignee and kind='board' and (status='Aktif' or id=c.assignee_id);
  if not found then raise exception 'Pilih pengurus aktif yang valid';end if;
 end if;
 if p_status is distinct from r.status then update public.records set status=p_status where id=p_id;end if;
 if p_assignee is distinct from c.assignee_id then
  update public.service_cases set assignee_id=p_assignee,updated_at=now() where record_id=p_id;
  insert into public.service_events(record_id,event_type,status,assignee_name,actor) values(p_id,'assignment',p_status,coalesce(new_name,''),auth.uid());
 end if;
 if clean_note<>'' then
  insert into public.service_events(record_id,event_type,status,note,actor) values(p_id,'note',p_status,clean_note,auth.uid());
  update public.service_cases set updated_at=now() where record_id=p_id;
 end if;
 if p_assignee is distinct from c.assignee_id or clean_note<>'' then
  insert into public.audit_log(actor,record_id,kind,action) values(auth.uid(),p_id,'aspiration','SERVICE_FOLLOWUP');
 end if;
end $$;
revoke all on function public.service_assignees_v130(),public.service_update_v130(uuid,text,uuid,text) from public,anon,authenticated;
grant execute on function public.service_assignees_v130(),public.service_update_v130(uuid,text,uuid,text) to authenticated;

-- Pelacakan publik tanpa akun: dua nilai wajib, kode UUID acak 122 bit.
-- Hanya metadata status. Tidak mengembalikan judul, kategori, kontak, isi,
-- catatan, lampiran, nama pengurus, ID rekaman, ataupun kode akses.
create or replace function public.track_service_v130(p_number text,p_code uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('number',c.number,'status',r.status,'created_at',r.created_at,
 'status_at',coalesce((select max(e.created_at) from public.service_events e where e.record_id=r.id and e.event_type='status'),c.created_at),
 'events',coalesce((select jsonb_agg(jsonb_build_object('status',e.status,'created_at',e.created_at) order by e.created_at,e.id) from public.service_events e where e.record_id=r.id and e.event_type='status'),'[]'::jsonb))
 from public.service_cases c join public.records r on r.id=c.record_id
 where c.number=upper(btrim(p_number)) and c.tracking_code=p_code and r.kind='aspiration'
$$;
revoke all on function public.track_service_v130(text,uuid) from public,anon,authenticated;
grant execute on function public.track_service_v130(text,uuid) to anon,authenticated;
commit;
