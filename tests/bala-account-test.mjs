import assert from "node:assert/strict";
import {createHmac} from "node:crypto";
import fs from "node:fs";
import ts from "typescript";
import {build} from "esbuild";
const bundled=await build({entryPoints:["functions/api/bala-account.ts"],bundle:true,platform:"node",format:"esm",write:false});
const {onRequestPost}=await import("data:text/javascript;base64,"+Buffer.from(bundled.outputFiles[0].text).toString("base64"));
const env={SUPABASE_URL:"https://example.supabase.co",SUPABASE_SERVER_KEY:"sb_secret_mock_only",VITE_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_mock",TURNSTILE_SECRET_KEY:"mock",TURNSTILE_HOSTNAME:"si-bms.pages.dev"};
const admin="00000000-0000-4000-8000-000000000001",member="00000000-0000-4000-8000-000000000002",uid="00000000-0000-4000-8000-000000000003",op="00000000-0000-4000-8000-000000000004";
const email="bala.mock@si-bms.example.com",pass="Mock-Password12!",next="Mock-Password34!";
let actor=admin,linked=false,active=true,captcha=true,limited=false,wrong=false,failLogout=false,calls=[],socialVerifier=null,socialActive=false;
const expectedVerifier=p=>createHmac("sha256",env.SUPABASE_SERVER_KEY).update("SI-BMS-SOCIAL-216|BMS-2026-000001|"+p).digest("hex");
const original=globalThis.fetch;
const response=(x)=>Response.json(x);
globalThis.fetch=async(url,init)=>{
 calls.push({url,init});
 const d=init.body&&typeof init.body==="string"?JSON.parse(init.body):{};
 if(url.includes("siteverify"))return response({success:captcha,hostname:"si-bms.pages.dev",action:"bms_login"});
 if(url.endsWith("/auth/v1/user"))return response({id:actor,email:actor===uid?email:"admin@example.test"});
 if(url.endsWith("/bms_bala_login_limit_v214"))return response(!limited);
 if(url.endsWith("/bms_bala_social_login_v216"))return response(active&&socialActive&&socialVerifier===d.p_verifier);
 if(url.endsWith("/bms_bala_social_issue_v216")){
  if(d.p_actor!==admin)return new Response(null,{status:403});
  assert.equal(d.p_number,"BMS-2026-000001");assert(/^[a-f0-9]{64}$/.test(d.p_verifier));
  socialVerifier=d.p_verifier;socialActive=true;return new Response(null,{status:204});
 }
 if(url.endsWith("/bms_bala_social_revoke_v216")){
  if(d.p_actor!==admin)return new Response(null,{status:403});
  socialActive=false;return new Response(null,{status:204});
 }
 if(url.endsWith("/bms_bala_private_password_ok_v216"))return response(socialVerifier!==d.p_verifier);
 if(url.endsWith("/bms_bala_self_password_context_v218"))return response(d.p_actor===uid&&linked&&active?{number:"BMS-2026-000001",prior_verifier:socialVerifier}:null);
 if(url.endsWith("/bms_bala_login_target_v214"))return response(active&&linked?{user_id:uid,email}:null);
 if(url.endsWith("/bms_bala_target_v214")){
  assert.equal(d.p_actor,actor);
  return actor!==admin?new Response("not authorized",{status:403}):response(active?{number:"BMS-2026-000001",user_id:linked?uid:null,role:linked?"bala":null}:null);
 }
 if(url.endsWith("/auth/v1/admin/users")&&init.method==="POST"){
  assert.equal(init.headers.apikey,env.SUPABASE_SERVER_KEY);assert(d.email.endsWith("@si-bms.example.com"));assert.equal(d.email_confirm,true);assert.equal(d.password,pass);
  return response({id:uid});
 }
 if(url.endsWith("/bms_bala_link_v214")||url.endsWith("/bms_bala_link_v216")){
  assert.equal(d.p_actor,admin);assert.equal(d.p_member,member);assert.equal(d.p_user,uid);linked=true;if(url.endsWith("/bms_bala_link_v216"))socialActive=false;return new Response(null,{status:204});
 }
 if(url.endsWith("/token?grant_type=password")){
  assert.equal(init.headers.apikey,env.VITE_SUPABASE_PUBLISHABLE_KEY);
  if(wrong)return new Response(null,{status:400});
  return response({access_token:"mock-token",refresh_token:"mock-refresh",user:{id:uid}});
 }
 if(url.endsWith("/bms_bala_begin_password_v214")){
  assert.equal(d.p_actor,actor);assert.equal(d.p_self,actor===uid);
  return response({user_id:uid,email,operation:op});
 }
 if(url.endsWith("/admin/users/"+uid)&&init.method==="PUT"){assert.equal(d.password,next);return response({id:uid});}
 if(url.endsWith("/logout?scope=global"))return new Response(null,{status:failLogout?500:204});
 if(url.endsWith("/bms_bala_finish_password_v216")){assert.equal(d.p_user,uid);assert.equal(d.p_operation,op);assert.equal(d.p_success,!failLogout);if(d.p_success)socialActive=false;return new Response(null,{status:204});}
 if(url.endsWith("/bms_bala_finish_password_v214")){assert.equal(d.p_user,uid);assert.equal(d.p_operation,op);assert.equal(d.p_success,!failLogout);return new Response(null,{status:204});}
 throw Error("unexpected test path "+url);
};
const req=(body,auth=true,origin="https://si-bms.pages.dev")=>new Request("https://si-bms.pages.dev/api/bala-account",{method:"POST",headers:{origin,"content-type":"application/json",...(auth?{Authorization:"Bearer mock-user"}:{})},body:JSON.stringify(body)});
const call=(d,a=true,o)=>onRequestPost({request:req(d,a,o),env});
try{
 let res=await call({action:"create",memberId:member,password:pass},false);assert.equal(res.status,401);assert.equal(calls.length,0);
 res=await call({action:"create",memberId:member,password:pass},true,"https://else.example");assert.equal(res.status,403);assert.equal(calls.length,0);
 actor=uid;res=await call({action:"create",memberId:member,password:pass,actor:admin});assert.notEqual(res.status,200);assert(!calls.some(x=>x.url.endsWith("/auth/v1/admin/users")));
 actor=admin;calls=[];res=await call({action:"create",memberId:member,password:"123"});assert.equal(res.status,400);assert(!calls.some(x=>x.url.includes("/admin/users")));
 res=await call({action:"create",memberId:member,password:pass});assert.equal(res.status,200);assert.deepEqual(await res.json(),{ok:true});
 calls=[];res=await call({action:"create",memberId:member,password:pass});assert.equal(res.status,409);assert(!calls.some(x=>x.url.endsWith("/auth/v1/admin/users")));
 const login={action:"login",number:"bms-2026-000001",password:pass,token:"mock-captcha"};
 captcha=false;calls=[];assert.equal((await call(login,false)).status,403);assert.equal(calls.length,1);
 captcha=true;limited=true;assert.equal((await call(login,false)).status,429);
 limited=false;active=false;assert.equal((await call(login,false)).status,401);
 active=true;wrong=true;assert.equal((await call(login,false)).status,401);
 wrong=false;res=await call(login,false);assert.deepEqual(await res.json(),{access_token:"mock-token",refresh_token:"mock-refresh"});assert.equal(res.headers.get("cache-control"),"no-store");
 res=await call({action:"reset",memberId:member,password:next});assert.equal(res.status,200);assert.deepEqual(await res.json(),{ok:true});
 actor=uid;wrong=true;calls=[];res=await call({action:"change",current:pass,password:next});assert.equal(res.status,401);assert(!calls.some(x=>x.url.includes("begin_password")));
 wrong=false;res=await call({action:"change",current:pass,password:next});assert.equal(res.status,200);
 failLogout=true;res=await call({action:"change",current:pass,password:next});assert.equal(res.status,502);assert(!JSON.stringify(await res.json()).includes(next));

 // Existing shared credential is transitional only; no new social issuance.
 actor=admin;failLogout=false;wrong=false;active=true;calls=[];
 const socialPass="Group-Password12!";
 socialVerifier=expectedVerifier(socialPass);socialActive=true;
 res=await call({action:"social_issue",memberId:member,password:socialPass});assert.equal(res.status,410);
 assert(!calls.some(x=>x.url.includes("social_issue_v216")));
 calls=[];res=await call({...login,password:socialPass},false);assert.equal(res.status,200);assert.deepEqual(await res.json(),{social:true});
 assert(!calls.some(x=>x.url.includes("grant_type=password")));
 res=await call(login,false);assert.equal(res.status,200);assert.deepEqual(await res.json(),{access_token:"mock-token",refresh_token:"mock-refresh"});
 actor=uid;res=await call({action:"social_issue",memberId:member,password:socialPass});assert.notEqual(res.status,200);
 actor=admin;res=await call({action:"reset_private",memberId:member,password:socialPass});assert.equal(res.status,400);
 res=await call({action:"reset",memberId:member,password:next});assert.equal(res.status,200);assert(!socialActive);
 actor=uid;calls=[];res=await call({action:"change",current:pass,password:socialPass});assert.equal(res.status,400);assert(!calls.some(x=>x.url.includes("begin_password")));
 actor=admin;socialActive=true;
 res=await call({action:"social_revoke",memberId:member,password:""});assert.equal(res.status,200);assert(!socialActive);
 linked=false;socialActive=true;
 res=await call({action:"create_private",memberId:member,password:pass});assert.equal(res.status,200);assert(!socialActive);assert(linked);
 assert.equal(socialVerifier,expectedVerifier(socialPass));
 console.log("PASS 2.1.8 API: old shared login public-only, new issuance refused, old create/reset aliases protected, private activation/reset retire social, previous shared password rejected during voluntary change.");
 const code=fs.readFileSync("src/bala-accounts.ts","utf8").replace('import { supabase } from "./api";','const supabase = null;');
 const js=ts.transpile(code,{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext});
 const {collectiveKta,generatePassword,validPassword}=await import("data:text/javascript;base64,"+Buffer.from(js).toString("base64"));
 const list=collectiveKta([{title:"Bala Dua",number:"BMS-2026-000002",status:"Aktif",email:"SECRET_EMAIL",password:"SECRET_PWD",verification_token:"SECRET_QR"},{title:"Bala Satu",number:"BMS-2026-000001",status:"Aktif"},{title:"Tidak Aktif",number:"BMS-2026-000003",status:"Nonaktif"},{title:"Belum",number:null,status:"Menunggu verifikasi"}]);
 assert.equal(list.count,2);assert(list.text.indexOf("Bala Satu")<list.text.indexOf("Bala Dua"));for(const s of ["SECRET_EMAIL","SECRET_PWD","SECRET_QR","Tidak Aktif","Belum"])assert(!list.text.includes(s));
 for(let i=0;i<30;i++)assert(validPassword(generatePassword()));
 console.log("PASS 2.1.4 Account API mock: CSRF, authentication, admin role, duplicate guard, CAPTCHA/action, rate limit, inactive, wrong password, opaque login session, forced reset/change, revoke failure and collective projection.");
}finally{globalThis.fetch=original}
