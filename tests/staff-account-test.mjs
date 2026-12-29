import assert from 'node:assert/strict';
import {build} from 'esbuild';
const bundled=await build({entryPoints:['functions/api/staff-account.ts'],bundle:true,platform:'node',format:'esm',write:false});
const {onRequestPost}=await import('data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].text).toString('base64'));
const env={SUPABASE_URL:'https://example.supabase.co',SUPABASE_SERVER_KEY:'sb_secret_mock_only',VITE_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_mock',TURNSTILE_SECRET_KEY:'mock',TURNSTILE_HOSTNAME:'si-bms.pages.dev'};
const admin='00000000-0000-4000-8000-000000000001',uid='00000000-0000-4000-8000-000000000002',operation='00000000-0000-4000-8000-000000000003',member='00000000-0000-4000-8000-000000000004',email='staff@example.com',password='Mock-Password12!',next='OtherPassword34!';
let effective='admin',actor=admin,calls=[],failUpdate=false,failRegister=false,preflightConflict=false,wrong=false,adopt=false;
const orig=globalThis.fetch;
const response=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{'content-type':'application/json'}});
globalThis.fetch=async(url,init)=>{
 const body=init.body?JSON.parse(init.body):null;calls.push({url,method:init.method,body,headers:init.headers});
 if(url.endsWith('/auth/v1/user'))return response({id:actor,email});
 if(url.endsWith('/rpc/current_bms_role')){assert.equal(init.headers.Authorization,'Bearer user-token');assert.equal(init.headers.apikey,env.VITE_SUPABASE_PUBLISHABLE_KEY);return response(effective);}
 assert(init.headers.apikey===env.SUPABASE_SERVER_KEY||url.includes('/token?'));
 if(url.endsWith('/bms_staff_preflight_v227')){assert.equal(body.p_actor,admin);assert.equal(body.p_adopt,adopt);return preflightConflict?response({},400):response(adopt?uid:null);}
 if(url.endsWith('/admin/users')&&init.method==='POST'){assert.equal(body.email,email);assert.equal(body.password,password);assert(body.email_confirm);return response({id:uid});}
 if(url.endsWith('/bms_staff_register_v227')){assert.equal(body.p_actor,admin);assert.equal(body.p_user,uid);assert(!('password' in body));return failRegister?response({},400):new Response(null,{status:204});}
 if(url.endsWith('/bms_staff_manage_v227')){assert.equal(body.p_actor,admin);assert.equal(body.p_user,uid);return new Response(null,{status:204});}
 if(url.endsWith('/token?grant_type=password'))return wrong?response({},401):response({user:{id:actor}});
 if(url.endsWith('/bms_staff_begin_reset_v227')){assert.equal(body.p_actor,actor);assert.equal(body.p_user,uid);return response({user_id:uid,email,operation});}
 if(url.endsWith('/admin/users/'+uid)&&init.method==='PUT'){assert.equal(body.password,next);return failUpdate?response({},500):response({id:uid});}
 if(url.endsWith('/bms_staff_finish_reset_v227')){assert.equal(body.p_actor,actor);assert.equal(body.p_operation,operation);assert.equal(body.p_success,!failUpdate);return new Response(null,{status:204});}
 throw Error('unexpected '+url);
};
const req=(body,auth=true,origin='https://si-bms.pages.dev')=>new Request('https://si-bms.pages.dev/api/staff-account',{method:'POST',headers:{origin,'content-type':'application/json',...(auth?{Authorization:'Bearer user-token'}:{})},body:JSON.stringify(body)});
const call=async (d,a=true,o)=>{const res=await onRequestPost({request:req(d,a,o),env});const r=await res.json();assert(!JSON.stringify(r).includes(password));assert(!JSON.stringify(r).includes(next));assert.equal(res.headers.get('cache-control'),'no-store');return {status:res.status,r}};
const create={action:'create',email,role:'sekretaris',name:'Pengurus Uji',memberId:member,password};
try{
 assert.equal((await call(create,false)).status,401);assert.equal(calls.length,0);
 assert.equal((await call(create,true,'https://else.example')).status,403);assert.equal(calls.length,0);
 effective='sekretaris';actor=uid;assert.equal((await call({...create,actor:admin})).status,403);assert(!calls.some(c=>c.url.includes('/admin/users')));
 effective='admin';actor=admin;calls=[];
 assert.equal((await call({...create,role:'admin'})).status,400);
 assert.equal((await call({...create,password:'123'})).status,400);
 assert.equal((await call({...create,email:'bala.fake@si-bms.example.com'})).status,400);
 assert(!calls.some(c=>c.url.includes('/admin/users')));
 preflightConflict=true;assert.equal((await call(create)).status,409);assert(!calls.some(c=>c.url.includes('/admin/users')));preflightConflict=false;
 assert.equal((await call(create)).status,200);
 failRegister=true;assert.equal((await call(create)).status,409);failRegister=false;
 calls=[];adopt=true;assert.equal((await call({...create,action:'adopt',password:undefined})).status,200);assert(!calls.some(c=>c.url.endsWith('/admin/users')));adopt=false;
 for(const action of ['disable','enable','edit'])assert.equal((await call({action,userId:uid,role:'bendahara',name:'Uji',memberId:member})).status,200);
 assert.equal((await call({action:'reset',userId:uid,password:next})).status,200);
 failUpdate=true;assert.equal((await call({action:'reset',userId:uid,password:next})).status,502);failUpdate=false;
 effective='bendahara';actor=uid;wrong=true;calls=[];assert.equal((await call({action:'change',current:password,password:next})).status,401);assert(!calls.some(c=>c.url.includes('begin_reset')));
 wrong=false;assert.equal((await call({action:'change',current:password,password:next,userId:admin})).status,200);
 effective=null;assert.equal((await call({action:'change',current:password,password:next})).status,403);
 console.log('PASS staff endpoint: origin/auth/role, no protected role, preflight, create/adopt, edit/toggle, reset failure, self reauthentication, stale session, no credential response.');
}finally{globalThis.fetch=orig}
