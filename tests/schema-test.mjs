import {PGlite} from '@electric-sql/pglite';import fs from 'node:fs';import assert from 'node:assert/strict';
const db=new PGlite();const schema=process.argv[2]||new URL("../supabase/schema.sql",import.meta.url);const ids={admin:'00000000-0000-4000-8000-000000000001',editor:'00000000-0000-4000-8000-000000000002',reviewer:'00000000-0000-4000-8000-000000000003',bendahara:'00000000-0000-4000-8000-000000000004'};
await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;grant usage on schema auth to anon,authenticated,service_role;grant execute on function auth.uid() to anon,authenticated,service_role;create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);alter table storage.objects enable row level security;grant usage on schema storage to authenticated;grant select,insert,delete on storage.objects to authenticated;`);
await db.exec(fs.readFileSync(schema,'utf8'));console.log('PASS schema SQL executed');
for(const [role,id] of Object.entries(ids)){await db.query('insert into auth.users values($1)',[id]);await db.query('insert into public.app_users values($1,$2)',[id,role]);}
async function as(role,uid=''){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[uid]);await db.exec('set role '+role);}
async function mustFail(sql,params=[]){let failed=false;try{await db.query(sql,params)}catch{failed=true}assert(failed,'must fail: '+sql)}
async function add(kind,title,status,data={}){let r=await db.query('insert into public.records(kind,title,status,data) values($1,$2,$3,$4) returning *',[kind,title,status,data]);return r.rows[0];}
await as('authenticated',ids.admin);
const unit=await add('unit','Pusat','Aktif',{level:'Pusat'}), child=await add('unit','Cabang','Aktif',{level:'Cabang',unitId:unit.id});
await mustFail("update public.records set data=jsonb_build_object('unitId',$1::text) where id=$2",[child.id,unit.id]);
const prog=await add('program','Program uji','Berjalan',{year:'2026',target:'Target',unitId:unit.id});
const act=await add('activity','Kegiatan uji','Selesai',{programId:prog.id,public:'Ya',description:'publik',owner:'RAHASIA'});
const member=await add('member','Nama Uji','Aktif',{contact:'dummy',domicile:'dummy',unitId:child.id});assert(member.member_number&&member.verification_token);
const finance=await add('finance','Penerimaan','Tercatat',{direction:'Penerimaan',amount:'1000',programId:prog.id});
const out=(await db.query('select public.create_document_output($1,$2) as doc',[prog.id,'program'])).rows[0].doc;assert(out.snapshot.related.length===2);assert(out.number);
await mustFail('delete from public.records where id=$1',[prog.id]);
await db.query("update public.organization set data=data||'{\"registrationOpen\":\"Ya\",\"privacy\":\"Kebijakan uji\"}'");
await as('anon');
await mustFail('select * from public.records');await mustFail('select * from public.organization');await mustFail('select * from public.document_outputs');
const feed=(await db.query('select public.public_feed() as feed')).rows[0].feed;assert.equal(feed.length,1);assert.equal(feed[0].data.description,'publik');assert(!JSON.stringify(feed).includes('RAHASIA'));assert(!JSON.stringify(feed).includes('Nama Uji'));
let v=(await db.query('select public.verify_member($1) as v',[member.verification_token])).rows[0].v;assert(v.number===member.member_number);assert(!JSON.stringify(v).includes('dummy'));assert.equal(v.initials,'N. U.');
await mustFail("select public.submit_public('member','Pengajuan','{\"contact\":\"x\",\"domicile\":\"x\",\"consent\":\"Ya\"}')");
await as('authenticated',ids.editor);
assert.equal((await db.query("select * from public.records where kind='member'")).rows.length,0);assert.equal((await db.query("select * from public.records where kind='finance'")).rows.length,0);await mustFail('select public.create_document_output($1,$2)',[prog.id,'program']);
await as('authenticated',ids.bendahara);
assert.equal((await db.query("select * from public.records where kind='program'")).rows.length,1);assert.equal((await db.query("select * from public.records where kind='member'")).rows.length,0);await mustFail("insert into public.records(kind,title,status,data) values('finance','invalid','Tercatat','{\"amount\":\"-1\",\"direction\":\"Pengeluaran\"}')");
await as('authenticated',ids.reviewer);await db.query("update public.records set status='Nonaktif' where id=$1",[member.id]);await as('anon');assert.equal((await db.query('select public.verify_member($1) as v',[member.verification_token])).rows[0].v,null);
await as('service_role');await db.query("select public.submit_public('member','Pengajuan','{\"contact\":\"x\",\"domicile\":\"x\",\"consent\":\"Ya\"}')");await as('authenticated',ids.reviewer);assert.equal((await db.query("select * from public.records where title='Pengajuan'")).rows[0].status,'Menunggu verifikasi');
await as('authenticated',ids.admin);await db.query('insert into storage.objects(bucket_id,name) values($1,$2)',['bms-private',member.id+'/file.pdf']);await mustFail('delete from public.records where id=$1',[member.id]);
await as('authenticated',ids.editor);assert.equal((await db.query("select * from storage.objects where bucket_id='bms-private'")).rows.length,0);
await db.close();console.log('PASS SQL: public projection, roles, unit cycle, references, KTA issue/revoke, document snapshot, private attachment, server-only submission');
