import assert from "node:assert/strict";
import {build} from "esbuild";
const bundled=await build({entryPoints:["functions/api/bala-account.ts"],bundle:true,platform:"node",format:"esm",write:false});
const {onRequestPost}=await import("data:text/javascript;base64,"+Buffer.from(bundled.outputFiles[0].text).toString("base64"));
const env={SUPABASE_URL:"https://example.supabase.co",SUPABASE_SERVER_KEY:"sb_secret_mock",VITE_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_mock",TURNSTILE_SECRET_KEY:"mock",TURNSTILE_HOSTNAME:"si-bms.pages.dev"};
const admin="00000000-0000-4000-8000-000000000001", op="00000000-0000-4000-8000-000000000004";
const members=[{id:"00000000-0000-4000-8000-000000000010",number:"BMS-2026-000001",uid:null},{id:"00000000-0000-4000-8000-000000000011",number:"BMS-2026-000002",uid:null}];
const authUsers=new Map(); let count=0;
const response=x=>Response.json(x), deny=()=>new Response(null,{status:403});
const user=uid=>authUsers.get(uid);
const jwt=uid=>"mock-"+uid;
const orig=globalThis.fetch;
globalThis.fetch=async(url,init)=>{
 const d=init.body&&typeof init.body==="string"?JSON.parse(init.body):{},headers=init.headers;
 if(url.includes("siteverify"))return response({success:true,hostname:"si-bms.pages.dev",action:"bms_login"});
 if(url.endsWith("/auth/v1/user")){const uid=headers.Authorization.replace("Bearer mock-","");return response({id:uid,email:user(uid)?.email||"admin@example.test"});}
 if(url.endsWith("/bms_bala_login_limit_v214"))return response(true);
 if(url.endsWith("/bms_bala_social_login_v216"))return response(false);
 if(url.endsWith("/bms_bala_private_password_ok_v216"))return response(d.p_actor===admin);
 if(url.endsWith("/bms_bala_target_v214")){if(d.p_actor!==admin)return deny();const m=members.find(x=>x.id===d.p_member);return response(m?{number:m.number,user_id:m.uid,role:m.uid?"bala":null}:null);}
 if(url.endsWith("/auth/v1/admin/users")&&init.method==="POST"){const uid="00000000-0000-4000-8000-"+String(++count+100).padStart(12,"0");authUsers.set(uid,{email:d.email,password:d.password});return response({id:uid});}
 if(url.endsWith("/bms_bala_link_v216")){if(d.p_actor!==admin)return deny();const m=members.find(x=>x.id===d.p_member);assert(!m.uid);m.uid=d.p_user;return new Response(null,{status:204});}
 if(url.endsWith("/bms_bala_login_target_v214")){const m=members.find(x=>x.number===d.p_number);return response(m?.uid?{user_id:m.uid,email:user(m.uid).email}:null);}
 if(url.endsWith("/token?grant_type=password")){const r=[...authUsers].find(([,u])=>u.email===d.email&&u.password===d.password);return r?response({access_token:jwt(r[0]),refresh_token:"refresh-"+r[0],user:{id:r[0]}}):deny();}
 if(url.endsWith("/bms_bala_self_password_context_v218")){const m=members.find(x=>x.uid===d.p_actor);return response(m?{number:m.number,prior_verifier:null}:null);}
 if(url.endsWith("/bms_bala_begin_password_v214")){const m=d.p_self?members.find(x=>x.uid===d.p_actor):d.p_actor===admin?members.find(x=>x.id===d.p_member):null;return m?.uid?response({user_id:m.uid,email:user(m.uid).email,operation:op}):deny();}
 if(url.includes("/admin/users/")&&init.method==="PUT"){const uid=url.split("/").at(-1);user(uid).password=d.password;return response({id:uid});}
 if(url.endsWith("/logout?scope=global")||url.endsWith("/bms_bala_finish_password_v216"))return new Response(null,{status:204});
 throw Error("Unexpected path: "+url);
};
const call=(body,actor)=>onRequestPost({env,request:new Request("https://si-bms.pages.dev/api/bala-account",{method:"POST",headers:{"content-type":"application/json",origin:"https://si-bms.pages.dev",...(actor?{Authorization:"Bearer "+jwt(actor)}:{})},body:JSON.stringify(body)})});
const shared="Mock-Initial12!",personal="Mock-Changed23!",reset="Mock-Reset34!";
const login=async(m,password)=>call({action:"login",number:m.number,password,token:"captcha"});
try{
 for(const m of members)assert.equal((await call({action:"create_private",memberId:m.id,password:shared},admin)).status,200);
 assert.notEqual(members[0].uid,members[1].uid);assert.notEqual(user(members[0].uid).email,user(members[1].uid).email);
 for(const m of members){const r=await login(m,shared);assert.equal(r.status,200);assert.equal((await r.json()).access_token,jwt(m.uid));}
 assert.equal((await call({action:"create_private",memberId:members[0].id,password:shared},admin)).status,409);
 assert.equal((await call({action:"change",current:shared,password:personal},members[0].uid)).status,200);
 assert.equal((await login(members[0],shared)).status,401);
 assert.equal((await login(members[0],personal)).status,200);
 assert.equal((await login(members[1],shared)).status,200);
 assert.equal((await call({action:"reset_private",memberId:members[1].id,password:reset},admin)).status,200);
 assert.equal((await login(members[1],shared)).status,401);
 assert.equal((await login(members[1],reset)).status,200);
 assert.equal((await login(members[0],personal)).status,200);
 console.log("PASS 2.1.9 private API mock: same initial password with distinct Auth users; change and reset affect only target account. No social token.");
}finally{globalThis.fetch=orig;}
