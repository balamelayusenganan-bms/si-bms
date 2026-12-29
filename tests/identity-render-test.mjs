import assert from "node:assert/strict";
import {build} from "esbuild";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {pathToFileURL} from "node:url";
const fixture=`
 import React from "react";
 import {renderToStaticMarkup} from "react-dom/server";
 import {PublicHierarchy,IdentityCardModal,DuplicatePanel} from "./src/identity";
 globalThis.location={href:"https://example.invalid/"};
 const m={id:"m",kind:"member",title:"Bala Fiktif Uji",status:"Aktif",member_number:"BMS-DEMO",verification_token:"fake",data:{memberType:"Bala Biasa",contact:"PRIVATE-CONTACT",email:"PRIVATE-EMAIL"}};
 const rows=[{id:"a",kind:"board",status:"Aktif",title:"Ketua Contoh",data:{position:"Ketua Umum",unitName:"MABES",memberId:"PRIVATE-MEMBER"}},{id:"b",kind:"board",status:"Aktif",title:"Bidang Contoh",data:{position:"Koordinator",bidang:"B03",unitName:"MABES"}},{id:"c",kind:"board",status:"Nonaktif",title:"Nama Nonaktif",data:{position:"Sekretaris",unitName:"MABES"}},{id:"d",kind:"board",status:"Aktif",title:"Jabatan Lain",data:{position:"Juru Adat",unitName:"MABES"}}];
 // Reverse the coordinator/member sequence intentionally in all 12 bidang.
 for(let i=1;i<=12;i++){
  const code="B"+String(i).padStart(2,"0");
  rows.push({id:code+"-a",kind:"board",status:"Aktif",title:code+" Anggota Uji",data:{position:"Anggota",bidang:code,unitName:"MABES"}});
  rows.push({id:code+"-c",kind:"board",status:"Aktif",title:code+" Koordinator Uji",data:{position:"Koordinator",bidang:code,unitName:"MABES"}});
 }
 export const hierarchy=renderToStaticMarkup(<PublicHierarchy rows={rows}/>);
 export const id=renderToStaticMarkup(<IdentityCardModal member={m} profile={{logo:""}} unit="MABES" onClose={()=>{}}/>);
 export const admin=renderToStaticMarkup(<DuplicatePanel records={[m]} refresh={async()=>{}} onArchives={()=>{}}/>);
`;
const temp=fs.mkdtempSync(path.join(os.tmpdir(),"bms221-render-"));
try{
 const out=path.join(temp,"render.mjs");
 await build({stdin:{contents:fixture,resolveDir:process.cwd(),loader:"tsx"},bundle:true,platform:"node",format:"esm",outfile:out,define:{"import.meta.env.VITE_SUPABASE_URL":"undefined","import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY":"undefined","import.meta.env.VITE_SUPABASE_ANON_KEY":"undefined","import.meta.env.VITE_TURNSTILE_SITE_KEY":"undefined"},jsx:"automatic",banner:{js:"import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);"}});
 const {hierarchy,id,admin}=await import(pathToFileURL(out).href);
 assert(hierarchy.includes("Ketua Contoh")&&hierarchy.includes("Bidang Contoh")&&hierarchy.includes("Jabatan lainnya")&&hierarchy.includes("Jabatan Lain"));
 assert(!hierarchy.includes("Nama Nonaktif")&&!hierarchy.includes("PRIVATE-MEMBER"));
 for(let i=1;i<=12;i++){
  const code="B"+String(i).padStart(2,"0");
  const coordinator=hierarchy.indexOf("<strong>"+code+" Koordinator Uji</strong>");
  const member=hierarchy.indexOf("<strong>"+code+" Anggota Uji</strong>");
  assert(coordinator>=0&&member>coordinator,code+" coordinator must precede member in DOM");
 }

 assert(id.includes("Bala Fiktif Uji")&&id.includes("BMS-DEMO")&&id.includes("DEPAN")&&id.includes("BELAKANG")&&id.includes("Satu Tanah"));
 assert(!id.includes("PRIVATE-CONTACT")&&!id.includes("PRIVATE-EMAIL"));
 assert(admin.includes("Manajemen duplikasi anggota"));
 const css=fs.readFileSync("src/styles.css","utf8");
 assert.match(css,/width:54mm;height:86mm/);
 console.log("PASS rendered HTML: board group and publication, card front/back/private fields, admin duplicate panel, print size.");
}finally{fs.rmSync(temp,{recursive:true,force:true})}
