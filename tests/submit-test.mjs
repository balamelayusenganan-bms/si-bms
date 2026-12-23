import assert from "node:assert/strict";
import { onRequestPost } from "../functions/api/submit.ts";
const request = (overrides={}) => new Request("https://si-bms.pages.dev/api/submit", {
  method:"POST",
  headers:{origin:"https://si-bms.pages.dev","content-type":"application/json"},
  body:JSON.stringify({kind:"member",title:"Test",data:{consent:"Ya",contact:"test",description:"test",unexpected:"must not be passed"},token:"test-token",...overrides})
});
const env = {SUPABASE_URL:"https://example.supabase.co",SUPABASE_SERVER_KEY:"sb_secret_test_only",TURNSTILE_SECRET_KEY:"test-only",TURNSTILE_HOSTNAME:"si-bms.pages.dev"};
const originalFetch = globalThis.fetch;
let calls=[];
let verdict={success:true,action:"bms_submit",hostname:"si-bms.pages.dev"};
let rpcStatus=204;
globalThis.fetch=async (url,init) => { calls.push({url,init}); if (url.includes("siteverify")) return Response.json(verdict); if (url==="https://example.supabase.co/rest/v1/rpc/submit_public") return new Response(null,{status:rpcStatus}); if (url==="https://example.supabase.co/rest/v1/rpc/submit_service_v130") return Response.json({number:"BMS-LAY-2026-000001",code:"00000000-0000-4000-8000-000000000099"}); throw new Error("Unexpected URL"); };
try{
  assert.equal((await onRequestPost({request:request(),env:{}})).status,503);
  assert.equal((await onRequestPost({request:request(),env:{...env,SUPABASE_SERVER_KEY:"sb_publishable_test"}})).status,503);
  assert.equal(calls.length,0);
  assert.equal((await onRequestPost({request:request({data:{consent:"Tidak"}}),env})).status,400);
  assert.equal(calls.length,0);
  verdict={...verdict,success:false};
  assert.equal((await onRequestPost({request:request(),env})).status,400);
  assert.equal(calls.length,1);
  verdict={...verdict,success:true};calls=[];
  const result=await onRequestPost({request:request(),env});
  assert.equal(result.status,200);assert.deepEqual(await result.json(),{ok:true});
  assert.equal(calls.length,2);
  assert.equal(calls[1].init.headers.apikey,env.SUPABASE_SERVER_KEY);
  assert.equal(calls[1].init.headers.Authorization,undefined);
  const body=JSON.parse(calls[1].init.body);assert.equal(body.p_kind,"member");assert.equal(body.p_data.unexpected,undefined);
  const jwt="eyJhbGciOiJIUzI1NiJ9."+Buffer.from(JSON.stringify({role:"service_role"})).toString("base64url")+".test";
  calls=[];
  assert.equal((await onRequestPost({request:request(),env:{...env,SUPABASE_SERVER_KEY:jwt}})).status,200);
  assert.equal(calls[1].init.headers.Authorization,"Bearer "+jwt);
  calls=[];
  const serviceResult=await onRequestPost({request:request({kind:"aspiration",title:"[Pengaduan] Test",data:{consent:"Ya",description:"Test",unexpected:"secret"}}),env});
  assert.equal(serviceResult.status,200);assert.equal((await serviceResult.json()).receipt.number,"BMS-LAY-2026-000001");assert.equal(serviceResult.headers.get("cache-control"),"no-store");
  assert(calls[1].url.endsWith("submit_service_v130"));assert.equal(JSON.parse(calls[1].init.body).p_data.unexpected,undefined);assert.equal(JSON.parse(calls[1].init.body).p_kind,undefined);
  rpcStatus=403;
  assert.equal((await onRequestPost({request:request(),env})).status,400);
  console.log("PASS: configuration guard, consent, CAPTCHA, secret and legacy key headers, allowlisted fields, RPC rejection");
}finally{globalThis.fetch=originalFetch;}
