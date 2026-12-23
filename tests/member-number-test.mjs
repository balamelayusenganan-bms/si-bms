import {PGlite} from '@electric-sql/pglite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const db=new PGlite();
const sql=name=>fs.readFileSync(new URL('../supabase/'+name,import.meta.url),'utf8');
const admin='00000000-0000-4000-8000-000000000001';
await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;grant usage on schema auth to anon,authenticated,service_role;grant execute on function auth.uid() to anon,authenticated,service_role;create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);alter table storage.objects enable row level security;grant usage on schema storage to authenticated;grant select,insert,delete on storage.objects to authenticated;`);
await db.exec(sql('schema.sql'));await db.exec(sql('migration_1_3_0.sql'));
await db.query('insert into auth.users(id) values($1)',[admin]);
await db.query("insert into public.app_users values($1,'admin')",[admin]);
await db.exec(sql('migration_2_0_0.sql'));await db.exec(sql('migration_2_1_0.sql'));
async function role(r='authenticated',uid=admin){
 await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[uid]);if(r!=='owner')await db.exec('set role '+r);
}
async function fail(q,args=[]){await assert.rejects(db.query(q,args));}
async function add(title,status,data={}){
 return (await db.query("insert into public.records(kind,title,status,data) values('member',$1,$2,$3) returning *",[title,status,data])).rows[0];
}
const base={contact:'uji',domicile:'uji',memberType:'Bala Biasa',approvalRef:'UJI',eligibleWni:'Ya',eligibleAge:'Ya',conduct:'Ya',adartConsent:'Ya'};
const upsert="insert into public.records(id,kind,title,status,data) values($1,'member',$2,$3,$4) on conflict(id) do update set title=excluded.title,status=excluded.status,data=excluded.data returning *";
const suffix=row=>Number(row.member_number.slice(-6));
await role();
const m=await add('Anggota Fiktif 1','Menunggu verifikasi',base);
// Reproduksi cacat lama: satu upsert gagal mengambil nomor 1, upsert sukses
// mengambil 2 pada INSERT spekulatif dan 3 pada UPDATE yang sebenarnya.
await fail(upsert,[m.id,m.title,'Aktif',{...base,eligibleAge:'Tidak'}]);
const old=(await db.query(upsert,[m.id,m.title,'Aktif',base])).rows[0];assert.equal(suffix(old),3);
const year=old.member_number.split('-')[1];const repair=sql('repair_first_member_number_2026.sql').replaceAll('BMS-2026-', 'BMS-'+year+'-');
console.log('PASS reproduksi nomor 000003 pada upsert versi lama');
await role('owner');await db.exec(sql('migration_2_1_2.sql'));
assert.equal((await db.query('select last_number::int n from public.bms_member_counter_v212')).rows[0].n,3);
assert.equal((await db.query('select member_number from public.records where id=$1',[m.id])).rows[0].member_number,old.member_number);
await db.exec(repair);
const repaired=(await db.query('select * from public.records where id=$1',[m.id])).rows[0];
assert.equal(suffix(repaired),1);assert.equal(repaired.verification_token,old.verification_token);
assert.equal((await db.query('select last_number::int n from public.bms_member_counter_v212')).rows[0].n,1);
await db.exec(sql('migration_2_1_2.sql'));assert.equal((await db.query('select last_number::int n from public.bms_member_counter_v212')).rows[0].n,1);
console.log('PASS koreksi bersyarat, QR sama, migrasi ulang tidak mengembalikan 000003');
await role();
await fail('select * from public.bms_member_counter_v212');
await fail('update public.bms_member_counter_v212 set last_number=0');
for(let i=0;i<2;i++){
 const r=(await db.query(upsert,[m.id,'Nama Fiktif '+i,'Aktif',base])).rows[0];assert.equal(suffix(r),1);assert.equal(r.verification_token,old.verification_token);
}
const p=await add('Anggota Fiktif 2','Menunggu verifikasi',base);assert.equal(p.member_number,null);
await fail(upsert,[p.id,p.title,'Aktif',{...base,eligibleAge:'Tidak'}]);
const conflict=await db.query("insert into public.records(id,kind,title,status,data) values($1,'member',$2,'Aktif',$3) on conflict(id) do nothing returning *",[p.id,p.title,base]);assert.equal(conflict.rows.length,0);
await db.exec('begin');const cancelled=(await db.query(upsert,[p.id,p.title,'Aktif',base])).rows[0];assert.equal(suffix(cancelled),2);await db.exec('rollback');
const next=(await db.query(upsert,[p.id,p.title,'Aktif',base])).rows[0];assert.equal(suffix(next),2);
await db.query("update public.records set status='Nonaktif' where id=$1",[p.id]);
const again=(await db.query(upsert,[p.id,p.title,'Aktif',base])).rows[0];assert.equal(suffix(again),2);assert.notEqual(again.verification_token,next.verification_token);
const third=await add('Anggota Fiktif 3','Aktif',base);assert.equal(suffix(third),3);
await role('anon','');await fail('select * from public.bms_member_counter_v212');
const v=(await db.query('select public.verify_member($1) v',[old.verification_token])).rows[0].v;assert.equal(v.number,repaired.member_number);
await role('owner');assert.equal((await db.query('select last_number::int n from public.bms_member_counter_v212')).rows[0].n,3);
try{await db.exec(repair);assert.fail('Koreksi kedua harus ditolak')}catch(e){assert.match(e.message,/Koreksi batal/);await db.exec('rollback').catch(()=>{});}
assert.equal((await db.query('select count(*)::int n from public.records where kind=\'member\' and member_number is not null')).rows[0].n,3);
console.log('PASS nomor berikutnya 000002, 000003; gagal/rollback/do nothing/edit tidak menghabiskan nomor; nonaktif-aktif mempertahankan nomor; isolasi penghitung, verifikasi QR, guard koreksi');
await db.close();
