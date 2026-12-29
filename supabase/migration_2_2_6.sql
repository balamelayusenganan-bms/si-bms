-- SI-BMS 2.2.6; additive, after 2.2.5. No existing records/accounts are overwritten.
begin;
create or replace function public.bms_photo_allowed_v222(p_name text)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.records r where r.kind='member' and r.status='Aktif'
 and r.member_number is not null and r.verification_token is not null and p_name=r.id::text||'/photo.jpg'
 and (public.current_bms_role() in ('admin','sekretaris') or (public.current_bms_role()='bala' and public.bms_own_member()=r.id)))
$$;
drop policy if exists bms_public_media_insert on storage.objects;
create policy bms_public_media_insert on storage.objects for insert to authenticated with check(bucket_id='bms-public' and ((split_part(name,'/',1)='logo' and public.current_bms_role()='admin') or (split_part(name,'/',1)='media' and public.current_bms_role() in ('admin','editor','sekretaris'))));

create table if not exists public.bms_cards_v226(
 id uuid primary key default gen_random_uuid(), member_id uuid not null references public.records(id),
 card_type text not null check(card_type in ('KTA','ID')), action text not null check(action in ('Siap cetak','Dicetak','Diserahkan','Cetak ulang')),
 note text not null default '', actor uuid not null, created_at timestamptz not null default clock_timestamp()
);
alter table public.bms_cards_v226 enable row level security;
revoke all on public.bms_cards_v226 from public,anon,authenticated;
create index if not exists bms_cards_v226_member on public.bms_cards_v226(member_id,card_type,created_at desc);
create or replace function public.bms_card_register_v226() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if coalesce(public.current_bms_role(),'') not in ('admin','sekretaris') then raise exception 'Akses register kartu ditolak';end if;
 return jsonb_build_object('events',coalesce((select jsonb_agg(to_jsonb(c) order by created_at desc,id) from public.bms_cards_v226 c),'[]'::jsonb),
 'photoIds',coalesce((select jsonb_agg(r.id) from public.records r where r.kind='member' and r.status='Aktif' and exists(select 1 from storage.objects o where o.bucket_id='bms-identity-photos' and o.name=r.id::text||'/photo.jpg')),'[]'::jsonb));
end $$;
create or replace function public.bms_card_log_v226(p_ids uuid[],p_type text,p_action text,p_note text) returns int language plpgsql security definer set search_path='' as $$
declare v uuid; prev text; n int=0;
begin
 if coalesce(public.current_bms_role(),'') not in ('admin','sekretaris') then raise exception 'Akses register kartu ditolak';end if;
 if coalesce(cardinality(p_ids),0) not between 1 and 500 or p_type is null or p_type not in ('KTA','ID') or p_action is null or p_action not in ('Siap cetak','Dicetak','Diserahkan','Cetak ulang') then raise exception 'Pilihan kartu tidak valid';end if;
 if p_action='Cetak ulang' and coalesce(btrim(p_note),'')='' then raise exception 'Isi alasan cetak ulang';end if;
 if length(coalesce(p_note,''))>1000 then raise exception 'Catatan terlalu panjang';end if;
 for v in select distinct x from unnest(p_ids) x order by x loop
  perform 1 from public.records where id=v and kind='member' and status='Aktif' and member_number is not null and verification_token is not null for update;
  if not found then raise exception 'Ada anggota tidak aktif atau belum memiliki KTA';end if;
  select action into prev from public.bms_cards_v226 where member_id=v and card_type=p_type order by created_at desc,id limit 1;
  if not ((p_action='Siap cetak' and prev is null) or (p_action='Dicetak' and coalesce(prev,'') in ('Siap cetak','Cetak ulang')) or (p_action='Diserahkan' and coalesce(prev,'')='Dicetak') or (p_action='Cetak ulang' and coalesce(prev,'') in ('Dicetak','Diserahkan'))) then raise exception 'Tahap register tidak sesuai; pilih anggota dengan status sebelumnya yang sama';end if;
  insert into public.bms_cards_v226(member_id,card_type,action,note,actor) values(v,p_type,p_action,coalesce(p_note,''),auth.uid());n=n+1;
 end loop;
 return n;
end $$;
create or replace function public.bms_finance_members_v226() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if coalesce(public.current_bms_role(),'') not in ('admin','bendahara') then raise exception 'Akses daftar iuran ditolak';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',title,'number',member_number) order by member_number,title) from public.records where kind='member' and status='Aktif' and member_number is not null),'[]'::jsonb);
end $$;

create table if not exists public.bms_cash_config_v226(
 id int primary key check(id=1), start_on date not null, bank_name text not null, holder text not null, last4 text not null check(last4~'^([0-9]{4})?$'),
 opening_cash bigint not null check(opening_cash>=0), opening_bank bigint not null check(opening_bank>=0), reference text not null,
 actor uuid not null, updated_at timestamptz not null default clock_timestamp()
);
create table if not exists public.bms_cash_transfers_v226(
 id uuid primary key default gen_random_uuid(), date date not null, from_account text not null check(from_account in ('Tunai','Bank')),
 amount bigint not null check(amount>0), reference text not null, note text not null default '', reverse_of uuid unique references public.bms_cash_transfers_v226(id),
 actor uuid not null, created_at timestamptz not null default clock_timestamp()
);
create unique index if not exists bms_cash_transfer_ref_v226 on public.bms_cash_transfers_v226(lower(reference));
create table if not exists public.bms_cash_reconciliations_v226(
 id uuid primary key default gen_random_uuid(), date date not null, statement_balance bigint not null, book_balance numeric not null,
 reference text not null, actor uuid not null, created_at timestamptz not null default clock_timestamp()
);
alter table public.bms_cash_config_v226 enable row level security;
alter table public.bms_cash_transfers_v226 enable row level security;
alter table public.bms_cash_reconciliations_v226 enable row level security;
revoke all on public.bms_cash_config_v226,public.bms_cash_transfers_v226,public.bms_cash_reconciliations_v226 from public,anon,authenticated;
create or replace function public.bms_cash_snapshot_v226() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if coalesce(public.current_bms_role(),'') not in ('admin','bendahara','ketua') then raise exception 'Akses buku kas ditolak';end if;
 return jsonb_build_object('config',(select to_jsonb(c) from public.bms_cash_config_v226 c where id=1),
 'transfers',coalesce((select jsonb_agg(to_jsonb(t) order by date,created_at,id) from public.bms_cash_transfers_v226 t),'[]'::jsonb),
 'reconciliations',coalesce((select jsonb_agg(to_jsonb(r) order by date desc,created_at desc) from public.bms_cash_reconciliations_v226 r),'[]'::jsonb));
end $$;
create or replace function public.bms_cash_action_v226(p_action text,p_payload jsonb) returns void language plpgsql security definer set search_path='' as $$
declare c public.bms_cash_config_v226%rowtype; t public.bms_cash_transfers_v226%rowtype; d date; ref text; amt bigint; a text; balance numeric; today date=(now() at time zone 'Asia/Pontianak')::date;
begin
 if coalesce(public.current_bms_role(),'') not in ('admin','bendahara') then raise exception 'Pengelolaan kas hanya Admin Utama/Bendahara';end if;
 perform pg_advisory_xact_lock(226001);
 ref=btrim(coalesce(p_payload->>'reference',''));d=(p_payload->>'date')::date;
 if ref='' or length(ref)>300 or d is null or d>today then raise exception 'Tanggal dan nomor bukti valid wajib';end if;
 select * into c from public.bms_cash_config_v226 where id=1 for update;
 if p_action='configure' then
  if c.id is not null then raise exception 'Saldo awal sudah ditetapkan; jangan input ulang. Catat koreksi berdasarkan bukti melalui transaksi';end if;
  if coalesce(p_payload->>'opening_cash','') !~ '^[0-9]{1,15}$' or coalesce(p_payload->>'opening_bank','') !~ '^[0-9]{1,15}$' or coalesce(btrim(p_payload->>'bank_name'),'')='' or coalesce(p_payload->>'last4','') !~ '^([0-9]{4})?$' then raise exception 'Lengkapi bank dan saldo awal rupiah';end if;
  insert into public.bms_cash_config_v226(id,start_on,bank_name,holder,last4,opening_cash,opening_bank,reference,actor) values(1,d,left(btrim(p_payload->>'bank_name'),150),left(coalesce(p_payload->>'holder',''),150),coalesce(p_payload->>'last4',''),(p_payload->>'opening_cash')::bigint,(p_payload->>'opening_bank')::bigint,ref,auth.uid());return;
 end if;
 if c.id is null or d<c.start_on then raise exception 'Tetapkan saldo awal; tanggal tidak boleh sebelum awal pembukuan';end if;
 if p_action='transfer' then
  a=p_payload->>'from_account';
  if coalesce(a,'') not in ('Tunai','Bank') or coalesce(p_payload->>'amount','') !~ '^[0-9]{1,15}$' then raise exception 'Kas asal dan nominal rupiah valid wajib';end if;
  amt=(p_payload->>'amount')::bigint;
  insert into public.bms_cash_transfers_v226(date,from_account,amount,reference,note,actor) values(d,a,amt,ref,left(coalesce(p_payload->>'note',''),1000),auth.uid());
 elsif p_action='reverse' then
  select * into t from public.bms_cash_transfers_v226 where id=(p_payload->>'id')::uuid;
  if t.id is null or t.reverse_of is not null or d<t.date or coalesce(btrim(p_payload->>'note'),'')='' then raise exception 'Transfer asli, tanggal dan alasan koreksi wajib';end if;
  insert into public.bms_cash_transfers_v226(date,from_account,amount,reference,note,reverse_of,actor) values(d,case when t.from_account='Bank' then 'Tunai' else 'Bank' end,t.amount,ref,left(p_payload->>'note',1000),t.id,auth.uid());
 elsif p_action='reconcile' then
  if coalesce(p_payload->>'statement_balance','') !~ '^-?[0-9]{1,15}$' then raise exception 'Saldo rekening koran rupiah wajib';end if;
  select c.opening_bank + coalesce(sum(case when data->>'direction'='Penerimaan' then (data->>'amount')::numeric else -(data->>'amount')::numeric end),0)
  into balance from public.records where kind='finance' and status='Tercatat' and data->>'account'='Bank' and data->>'direction' in ('Penerimaan','Pengeluaran') and data->>'amount' ~ '^[0-9]{1,15}$' and data->>'date' between c.start_on::text and d::text;
  select balance+coalesce(sum(case when from_account='Tunai' then amount else -amount end),0) into balance from public.bms_cash_transfers_v226 where date between c.start_on and d;
  insert into public.bms_cash_reconciliations_v226(date,statement_balance,book_balance,reference,actor) values(d,(p_payload->>'statement_balance')::bigint,balance,ref,auth.uid());
 else raise exception 'Tindakan kas tidak dikenal';end if;
end $$;

-- Admin records an actual external decision, never assumes Ketua/Pakar identity.
create table if not exists public.bms_recorded_approval_v226(
 id uuid primary key default gen_random_uuid(), record_id uuid not null references public.records(id),
 step text not null check(step in ('review','approve')), authority_name text not null, reference text not null,
 decision_date date not null, actor uuid not null, old_status text not null, source_title text not null, source_data jsonb not null,
 created_at timestamptz not null default clock_timestamp(), unique(record_id,step)
);
alter table public.bms_recorded_approval_v226 enable row level security;
revoke all on public.bms_recorded_approval_v226 from public,anon,authenticated;
create or replace function public.bms_prepare_v2() returns trigger language plpgsql security definer set search_path='' as $$
declare r text=public.current_bms_role(); threshold text; base date; expected date; n int; d jsonb;
begin
 new.bidang_code=nullif(new.data->>'bidang','');
 new.member_ref=nullif(new.data->>'memberId','')::uuid;
 new.meeting_ref=nullif(new.data->>'meetingId','')::uuid;
 new.decision_ref=nullif(new.data->>'decisionId','')::uuid;
 if new.member_ref is not null and not exists(select 1 from public.records where id=new.member_ref and kind='member') then raise exception 'Referensi Bala tidak valid';end if;
 if new.meeting_ref is not null and not exists(select 1 from public.records where id=new.meeting_ref and kind='meeting') then raise exception 'Referensi rapat tidak valid';end if;
 if new.decision_ref is not null and not exists(select 1 from public.records where id=new.decision_ref and kind='decision') then raise exception 'Referensi keputusan tidak valid';end if;
 if new.kind='activity' and new.program_id is not null then
  select bidang_code into new.bidang_code from public.records where id=new.program_id;
  if new.bidang_code is not null then new.data=jsonb_set(new.data,'{bidang}',to_jsonb(new.bidang_code));else new.data=new.data-'bidang';end if;
 end if;
 if new.kind='program' and TG_OP='UPDATE' and new.bidang_code is distinct from old.bidang_code and exists(select 1 from public.records where program_id=new.id) then raise exception 'Bidang program sudah digunakan kegiatan/transaksi; buat program baru';end if;
 if new.kind='finance' and new.program_id is not null then
  select bidang_code into new.bidang_code from public.records where id=new.program_id;
  if new.bidang_code is not null then new.data=jsonb_set(new.data,'{bidang}',to_jsonb(new.bidang_code));else new.data=new.data-'bidang';end if;
 end if;
 if r='koordinator' and new.kind='activity' and (new.status='Dipublikasikan' or new.data->>'public'='Ya') then raise exception 'Publikasi hanya oleh pengelola berwenang';end if;
 if new.kind='member_event' and TG_OP='UPDATE' and old.status='Tercatat' and (new.data is distinct from old.data or new.title<>old.title or new.status<>old.status) then raise exception 'Riwayat tercatat tidak dapat diubah';end if;
 if new.kind='member' and new.status='Aktif' and (TG_OP='INSERT' or old.status<>'Aktif' or new.data->>'memberType' is distinct from old.data->>'memberType') then
  if new.data->>'memberType' is null or new.data->>'memberType' not in ('Bala Pendiri','Bala Biasa','Bala Kehormatan') or coalesce(btrim(new.data->>'approvalRef'),'')='' then raise exception 'Isi jenis Bala dan dasar persetujuan';end if;
  if new.data->>'memberType'='Bala Biasa' and (new.data->>'eligibleWni' is distinct from 'Ya' or new.data->>'eligibleAge' is distinct from 'Ya' or new.data->>'conduct' is distinct from 'Ya' or new.data->>'adartConsent' is distinct from 'Ya') then raise exception 'Verifikasi semua persyaratan Pasal 13';end if;
 end if;
 if new.kind='member' and TG_OP='UPDATE' and new.status is distinct from old.status and new.status in ('Dibekukan','Mengundurkan diri','Meninggal','Diberhentikan') and coalesce(btrim(new.data->>'verificationNote'),'')='' then raise exception 'Catat dasar perubahan status';end if;
 if new.kind='board' and coalesce(new.data->>'start','')<>'' and coalesce(new.data->>'end','')<>'' then
  if (new.data->>'end')::date < (new.data->>'start')::date or (new.data->>'end')::date > ((new.data->>'start')::date+interval '4 years')::date then raise exception 'Masa bakti maksimal empat tahun';end if;
 end if;
 if new.kind='meeting' and coalesce(new.data->>'eligibleIds','')<>'' then
  if jsonb_typeof((new.data->>'eligibleIds')::jsonb)<>'array' or jsonb_typeof((new.data->>'presentIds')::jsonb)<>'array' or jsonb_array_length((new.data->>'eligibleIds')::jsonb)<>coalesce(nullif(new.data->>'eligibleCount','')::int,-1) or jsonb_array_length((new.data->>'presentIds')::jsonb)<>coalesce(nullif(new.data->>'presentCount','')::int,-1) or not ((new.data->>'eligibleIds')::jsonb @> (new.data->>'presentIds')::jsonb) then raise exception 'Register hadir tidak sesuai dengan jumlah hak suara';end if;
 end if;
 if new.kind='decision' and new.status<>'Draf' and (new.meeting_ref is null or coalesce(btrim(new.data->>'number'),'')='' or not exists(select 1 from public.records where id=new.meeting_ref and status='Selesai')) then raise exception 'Keputusan perlu nomor dan forum selesai';end if;
 if new.kind='asset' and new.status='Dihapus' and (TG_OP='INSERT' or old.status<>'Dihapus') and new.decision_ref is null then raise exception 'Penghapusan aset membutuhkan referensi keputusan';end if;
 if new.kind in ('finance','cooperation') then
  -- Rows already recorded in 1.x are preserved; irreversible values cannot be edited.
  if TG_OP='UPDATE' and old.status in ('Disetujui','Tercatat','Selesai') then
   if new.title is distinct from old.title or new.data is distinct from old.data then raise exception 'Data sudah disetujui / tercatat; buat koreksi terpisah';end if;
   if new.status<>old.status and not (old.status='Disetujui' and new.status=case when new.kind='finance' then 'Tercatat' else 'Selesai' end) then raise exception 'Transisi status tidak diperbolehkan';end if;
  end if;
  if new.status='Disetujui' and (TG_OP='INSERT' or old.status<>'Disetujui') and not ((r='ketua' or (r='admin' and TG_OP='UPDATE' and exists(select 1 from public.bms_recorded_approval_v226 a where a.record_id=new.id and a.step='approve' and a.actor=auth.uid() and a.old_status=old.status and a.source_title=new.title and a.source_data=new.data))) and TG_OP='UPDATE' and old.status='Menunggu persetujuan') then raise exception 'Persetujuan hanya melalui Ketua Umum';end if;
  if new.kind='finance' then
   if new.status in ('Menunggu persetujuan','Tercatat','Disetujui') and (TG_OP='INSERT' or old.status is distinct from new.status) and (coalesce(btrim(new.data->>'reference'),'')='' or coalesce(new.data->>'date','')='' or coalesce(new.data->>'account','') not in ('Tunai','Bank')) then raise exception 'Tanggal, kas/rekening, dan bukti wajib';end if;
   if new.status='Tercatat' and new.data->>'direction'='Pengeluaran' and (TG_OP='INSERT' or old.status not in ('Disetujui','Tercatat')) then raise exception 'Pengeluaran membutuhkan persetujuan Ketua';end if;
   if new.status='Disetujui' and new.data->>'direction'='Pengeluaran' then
    select case when coalesce(btrim(data->>'expenseThresholdRef'),'')<>'' then data->>'expenseThreshold' else '' end into threshold from public.organization where id=1;
    if coalesce(threshold,'') !~ '^[0-9]{1,15}$' then raise exception 'Tetapkan batas nominal pengeluaran di Profil website terlebih dahulu';end if;
    if (new.data->>'amount')::numeric > threshold::numeric and not exists(select 1 from public.records q join public.records m on m.id=q.meeting_ref where q.id=new.decision_ref and q.kind='decision' and q.status<>'Draf' and m.data->>'meetingType'='Rapat Pengurus') then raise exception 'Pengeluaran melebihi batas memerlukan keputusan Rapat Pengurus';end if;
   end if;
  elsif new.status='Disetujui' and new.data->>'commitment'='Ya' and not exists(select 1 from public.records q join public.records m on m.id=q.meeting_ref where q.id=new.decision_ref and q.status<>'Draf' and m.data->>'meetingType'='Rapat Pengurus') then raise exception 'Komitmen keuangan/jangka panjang memerlukan keputusan Rapat Pengurus';end if;
  if new.kind='cooperation' and new.status='Selesai' and (TG_OP='INSERT' or old.status not in ('Disetujui','Selesai')) then raise exception 'Kerja sama belum disetujui';end if;
 end if;
 if new.kind='annual_report' then
  if new.status='Disetujui' and (TG_OP='INSERT' or old.status<>'Disetujui') and not (r='ketua' or (r='admin' and TG_OP='UPDATE' and exists(select 1 from public.bms_recorded_approval_v226 a where a.record_id=new.id and a.step='approve' and a.actor=auth.uid() and a.old_status=old.status and a.source_title=new.title and a.source_data=new.data))) then raise exception 'Ringkasan disetujui Ketua';end if;
  if new.status='Diperiksa' and (TG_OP='INSERT' or old.status<>'Diperiksa') and not (r='pakar' or (r='admin' and TG_OP='UPDATE' and exists(select 1 from public.bms_recorded_approval_v226 a where a.record_id=new.id and a.step='review' and a.actor=auth.uid() and a.old_status=old.status and a.source_title=new.title and a.source_data=new.data))) then raise exception 'Pemeriksaan oleh Dewan Pakar';end if;
  if new.status='Disetujui' and new.data->>'category'='Tahunan' and (TG_OP='INSERT' or old.status not in ('Diperiksa','Disetujui')) then raise exception 'LPJ tahunan harus diperiksa Dewan Pakar';end if;
  if TG_OP='UPDATE' and old.status in ('Diperiksa','Disetujui') and (new.data is distinct from old.data or new.title<>old.title or (new.status<>old.status and not (old.status='Diperiksa' and new.status='Disetujui'))) then raise exception 'Laporan sudah diperiksa/disetujui; buat versi revisi baru';end if;
 end if;
 if new.kind='internal_complaint' then
  if TG_OP='INSERT' then
   if r is distinct from 'bala' or public.bms_own_member() is null then raise exception 'Hanya Bala aktif dapat mengajukan';end if;
   if coalesce(new.data->>'recipient','') not in ('ketua','kehormatan','pembina','pakar') or coalesce(btrim(new.data->>'description'),'')='' then raise exception 'Penerima dan fakta wajib';end if;
   new.complaint_owner=auth.uid();new.status='Diterima';
   -- discard client-provided handling fields; estimated 30 weekdays, confirmed by recipient
   base=(now() at time zone 'Asia/Pontianak')::date;expected=base;n=0;
   while n<30 loop expected=expected+1;if extract(isodow from expected)<6 then n=n+1;end if;end loop;
   new.data=jsonb_build_object('recipient',new.data->>'recipient','description',new.data->>'description','evidence',coalesce(new.data->>'evidence',''),'estimatedDue',expected::text);
  else
   if r='bala' then raise exception 'Pengajuan telah dikirim; hubungi penerima untuk tambahan';end if;
   new.complaint_owner=old.complaint_owner;
   if new.data->>'recipient' is distinct from old.data->>'recipient' or new.data->>'description' is distinct from old.data->>'description' or new.data->>'evidence' is distinct from old.data->>'evidence' or new.data->>'estimatedDue' is distinct from old.data->>'estimatedDue' or new.title<>old.title then raise exception 'Isi asli dan penerima pengaduan tidak dapat diubah';end if;
   if coalesce(new.data->>'due','')<>'' and (new.data->>'due')::date > (old.data->>'estimatedDue')::date and coalesce(btrim(new.data->>'extension'),'')='' then raise exception 'Catat alasan perpanjangan / hari libur';end if;
   if new.status='Selesai' and coalesce(btrim(new.data->>'result'),'')='' then raise exception 'Hasil kepada pelapor wajib';end if;
  end if;
 else new.complaint_owner=null;end if;
 return new;
end $$;
create or replace function public.bms_record_approval_v226(p_id uuid,p_step text,p_name text,p_ref text,p_date date) returns void language plpgsql security definer set search_path='' as $$
declare x public.records%rowtype; next_status text;
begin
 if public.current_bms_role() is distinct from 'admin' then raise exception 'Hanya Admin Utama dapat mencatat dokumen persetujuan eksternal';end if;
 if coalesce(btrim(p_name),'')='' or coalesce(btrim(p_ref),'')='' or length(p_name)>150 or length(p_ref)>300 or p_date is null or p_date>(now() at time zone 'Asia/Pontianak')::date then raise exception 'Nama pejabat, nomor bukti dan tanggal keputusan wajib';end if;
 select * into x from public.records where id=p_id for update;
 if not found then raise exception 'Data tidak ditemukan';end if;
 if p_step='approve' and ((x.kind in ('finance','cooperation') and x.status='Menunggu persetujuan') or (x.kind='annual_report' and x.status in ('Draf','Diperiksa'))) then next_status='Disetujui';
 elsif p_step='review' and x.kind='annual_report' and x.status='Draf' then next_status='Diperiksa';
 else raise exception 'Tahap keputusan tidak sesuai';end if;
 insert into public.bms_recorded_approval_v226(record_id,step,authority_name,reference,decision_date,actor,old_status,source_title,source_data) values(p_id,p_step,btrim(p_name),btrim(p_ref),p_date,auth.uid(),x.status,x.title,x.data);
 update public.records set status=next_status where id=p_id;
 insert into public.audit_log(actor,record_id,kind,action) values(auth.uid(),p_id,x.kind,'RECORDED_'||upper(p_step));
end $$;
create or replace function public.bms_approval_history_v226() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if coalesce(public.current_bms_role(),'') not in ('admin','ketua','pakar') then raise exception 'Akses riwayat ditolak';end if;
 return coalesce((select jsonb_agg(to_jsonb(a)-'source_data' order by created_at desc) from public.bms_recorded_approval_v226 a),'[]'::jsonb);
end $$;
revoke all on function public.bms_card_register_v226(),public.bms_card_log_v226(uuid[],text,text,text),public.bms_finance_members_v226(),public.bms_cash_snapshot_v226(),public.bms_cash_action_v226(text,jsonb),public.bms_record_approval_v226(uuid,text,text,text,date),public.bms_approval_history_v226() from public,anon,authenticated;
grant execute on function public.bms_card_register_v226(),public.bms_card_log_v226(uuid[],text,text,text),public.bms_finance_members_v226(),public.bms_cash_snapshot_v226(),public.bms_cash_action_v226(text,jsonb),public.bms_record_approval_v226(uuid,text,text,text,date),public.bms_approval_history_v226() to authenticated;
commit;
