// Optional canvas adapter test. In this workspace @napi-rs/canvas is preinstalled.
// Does not emulate browser events, Storage HTTP, or actual print layout.
import assert from "node:assert/strict";
import {build} from "esbuild";
import {createRequire} from "node:module";
const {createCanvas,Image}=createRequire(import.meta.url)("@napi-rs/canvas");
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import {pathToFileURL} from "node:url";
globalThis.Image=Image;
globalThis.document={createElement:(name)=>{assert.equal(name,"canvas");return createCanvas(300,150);}};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"bms-canvas-"));
const output=process.env.BMS_CARD_OUTPUT||dir;
fs.mkdirSync(output,{recursive:true});
try{
 const outfile=path.join(dir,"test.mjs");
 await build({stdin:{contents:'export {renderCardArtwork} from "./src/card-art"; export {drawCrop,loadPhotoImage} from "./src/identity-photo";',resolveDir:process.cwd(),loader:"ts"},bundle:true,platform:"node",format:"esm",outfile,define:{"import.meta.env.VITE_SUPABASE_URL":"undefined","import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY":"undefined","import.meta.env.VITE_SUPABASE_ANON_KEY":"undefined","import.meta.env.VITE_TURNSTILE_SITE_KEY":"undefined"},banner:{js:"import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);"}});
 const {renderCardArtwork,drawCrop,loadPhotoImage}=await import(pathToFileURL(outfile).href);
 const src=createCanvas(800,600),ct=src.getContext("2d");
 ct.fillStyle="#b7c8d3";ct.fillRect(0,0,800,600);ct.fillStyle="#345879";ct.fillRect(0,0,350,600);
 ct.fillStyle="#d2a75a";ct.beginPath();ct.arc(430,250,150,0,Math.PI*2);ct.fill();ct.fillStyle="#68433a";ct.fillRect(360,400,160,200);
 const img=await loadPhotoImage(src.toDataURL());
 const crop=createCanvas(570,660),ctx=crop.getContext("2d");
 drawCrop(ctx,img,{zoom:1,x:0,y:0,rotation:0});const before=crop.toDataURL();
 drawCrop(ctx,img,{zoom:1.55,x:.35,y:-.25,rotation:90});const cropped=crop.toDataURL("image/jpeg");assert.notEqual(cropped,before);
 const logo=await loadPhotoImage("data:image/png;base64,"+fs.readFileSync("public/icons/bms-192.png").toString("base64"));
 const m={id:"m",title:"Bala Contoh Alfa",kind:"member",status:"Aktif",member_number:"BMS-DEMO-000001",verification_token:"contoh-tidak-sah",data:{memberType:"Bala Biasa",contact:"PRIVATE-CONTACT"}};
 const b={id:"b",kind:"board",status:"Aktif",data:{position:"Koordinator Teknologi dan Informasi",bidang:"B12",start:"2026-01-01",end:"2030-01-01"}};
 const subject={id:"m",member:m,unit:"MABES"};
 const single=await renderCardArtwork(subject,cropped,{image:logo,warning:""},"https://example.invalid/",true);
 const board=await renderCardArtwork({...subject,id:"b",board:b},cropped,{image:logo,warning:""},"https://example.invalid/",true);
 const noPhoto=await renderCardArtwork({...subject,member:{...m,title:"Bala Contoh Beta",member_number:"BMS-DEMO-000002"}},"",{image:logo,warning:""},"https://example.invalid/",true);
 for(const [label,a] of Object.entries({single,board,noPhoto})){
   for(const side of ["front","back"]){const data=a[side];assert(data.startsWith("data:image/png;base64,"));const file=Buffer.from(data.split(",")[1],"base64");assert.equal(file.readUInt32BE(16),638);assert.equal(file.readUInt32BE(20),1016);fs.writeFileSync(path.join(output,label+"-"+side+".png"),file);}
 }
 fs.writeFileSync(path.join(output,"crop.png"),Buffer.from(crop.toDataURL().split(",")[1],"base64"));
 console.log("PASS actual canvas rendering, cropped photo transform, PNG 638x1016, three front/back sets; outputs:",output);
}finally{fs.rmSync(dir,{recursive:true,force:true});}
