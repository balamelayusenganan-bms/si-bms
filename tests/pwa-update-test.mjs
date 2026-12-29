import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { build } from "esbuild";
const bundle=await build({entryPoints:["src/pwa-policy.ts"],bundle:true,platform:"node",format:"esm",write:false});
const {parseVersion,isSafeUpdatePage,mayAutoReload,PWA_RELOAD_COOLDOWN}=await import("data:text/javascript;base64,"+Buffer.from(bundle.outputFiles[0].text).toString("base64"));
assert.equal(parseVersion({version:"2.1.10"}),"2.1.10");
for(const invalid of [null,{}, {version:"<html>"},{version:"2.1"},{version:42},{version:"2.1.10<script>"}])assert.equal(parseVersion(invalid),null);
for(const page of ["home","guide","news","agenda","privacy"])assert(isSafeUpdatePage(page,null));
for(const page of ["register","aspiration","login","forgot","reset","track","admin/member","admin/accounts","admin/staff-accounts","admin/security","admin/settings","admin/finance","admin/governance"])assert(!isSafeUpdatePage(page,"admin"),page);
assert(isSafeUpdatePage("admin/dashboard","admin"));
assert(!isSafeUpdatePage("admin/dashboard","bala"));
assert(!isSafeUpdatePage("admin/guide","bala"));
assert(!isSafeUpdatePage("admin/dashboard",null));
const now=100_000;
const marker=JSON.stringify({from:"2.1.10",to:"2.1.11",at:now});
assert(mayAutoReload(null,"2.1.10","2.1.11",now));
assert(!mayAutoReload(marker,"2.1.10","2.1.11",now+1000));
assert(mayAutoReload(marker,"2.1.10","2.1.11",now+PWA_RELOAD_COOLDOWN+1));
assert(mayAutoReload(marker,"2.1.11","2.1.12",now+1000));
assert(!mayAutoReload(null,"2.1.10","2.1.10",now));
console.log("PASS PWA policy: strict release metadata, safe routes only, protect Bala and editors, cooldown per version.");

// Simulated worker lifecycle and fetch; no network or real data.
const listeners={}, cacheLog=[], deleted=[];
let skipped=0,claimed=0,offline=false,fetchLog=[];
const current=JSON.parse(fs.readFileSync("package.json","utf8")).version;
const currentCache="si-bms-offline-v"+current;
const offlineResponse={offline:true};
class WorkerRequest { constructor(path,options={}) { this.url=new URL(path,"https://example.test/").href;Object.assign(this,options); } }
const worker={
 self:{location:{origin:"https://example.test"},addEventListener:(event,f)=>{listeners[event]=f;},skipWaiting:async()=>{skipped++;},clients:{claim:async()=>{claimed++;}}},
 URL,Request:WorkerRequest,Response,
 caches:{
  open:async(name)=>({addAll:async(requests)=>{cacheLog.push({name,requests});},match:async()=>offlineResponse}),
  keys:async()=>["unrelated-app-cache","si-bms-offline-v2.1.9",currentCache],
  delete:async(name)=>{deleted.push(name);},
 },
 fetch:async(request,options)=>{fetchLog.push([request,options]);if(offline)throw Error("offline");return {network:true};}
};
vm.runInNewContext(fs.readFileSync("public/sw.js","utf8"),worker);
const lifecycle=event=>new Promise((resolve,reject)=>listeners[event]({waitUntil:p=>p.then(resolve,reject)}));
await lifecycle("install");
assert.equal(skipped,1);assert.equal(cacheLog[0].name,currentCache);
assert.deepEqual(Array.from(cacheLog[0].requests.map(x=>new URL(x.url).pathname)),["/offline.html","/icons/bms-192.png"]);
assert(cacheLog[0].requests.every(x=>x.cache==="reload"&&x.credentials==="omit"));
await lifecycle("activate");assert.equal(claimed,1);assert.deepEqual(deleted,["si-bms-offline-v2.1.9"]);
const swfetch=(path,method="GET",mode="cors")=>{let response;listeners.fetch({request:{url:new URL(path,"https://example.test/").href,method,mode},respondWith:p=>{response=p}});return response;};
assert.equal(swfetch("/api/submit","POST"),undefined);
assert.equal(swfetch("/api/bala-account"),undefined);
assert.equal(swfetch("/version.json"),undefined);
assert.equal(swfetch("/assets/test.js"),undefined);
assert.equal(swfetch("https://external.example/data"),undefined);
assert.equal((await swfetch("/","GET","navigate")).network,true);
assert.equal(fetchLog.at(-1)[1].cache,"no-store");
offline=true;
assert.equal((await swfetch("/","GET","navigate")).offline,true);
const manifest=JSON.parse(fs.readFileSync("dist/version.json","utf8"));
assert.equal(manifest.version,current);
assert.match(fs.readFileSync("dist/_headers","utf8"),/\/version\.json\s+Cache-Control: no-store/);
console.log("PASS PWA lifecycle: activate without forced client reload, static-only offline cache, API/version passthrough, network-only navigation and verified generated release.");
