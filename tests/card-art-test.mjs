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
const textDraws=[];let canvasCount=0;
globalThis.document={createElement:(name)=>{
 assert.equal(name,"canvas");
 const canvas=createCanvas(300,150), ctx=canvas.getContext("2d"), canvasId=++canvasCount;
 const original=ctx.fillText.bind(ctx);
 ctx.fillText=(text,x,y,maxWidth)=>{
  const m=ctx.measureText(text);
  textDraws.push({canvasId,text,x,y,maxWidth,font:ctx.font,width:m.width,inkWidth:2*Math.max(m.actualBoundingBoxLeft||0,m.actualBoundingBoxRight||0)});
  return maxWidth===undefined?original(text,x,y):original(text,x,y,maxWidth);
 };
 return canvas;
}};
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
 textDraws.length=0;
 const single=await renderCardArtwork(subject,cropped,{image:logo,warning:""},"https://example.invalid/",true);
 assert(textDraws.some(d=>d.text==="Anggota"));assert(!textDraws.some(d=>d.text==="Bala Biasa"));
 textDraws.length=0;
 const linked=await renderCardArtwork({...subject,office:{id:"b",position:"Koordinator",bidang:"B12",unitName:"MABES",start:"2020-01-01",end:"2999-01-01"}},cropped,{image:logo,warning:""},"https://example.invalid/",true);
 assert(textDraws.some(d=>d.text==="Koordinator"));assert(textDraws.some(d=>d.text==="Teknologi dan Informasi"));assert(!textDraws.some(d=>d.text==="Bala Biasa"));assert.equal(linked.back,single.back);
 const board=await renderCardArtwork({...subject,id:"b",board:b},cropped,{image:logo,warning:""},"https://example.invalid/",true);
 const nameSamples=[
 "Bala Contoh A",
 "BALA CONTOH PANJANG, S. Kep., Ners., M.A.P",
 "Bala Contoh Dengan Nama Lengkap yang Panjang Sekali, S.Pd., S.H., M.Si., M.Kn., Ph.D.",
 "Bala "+"W".repeat(180)
 ];
 let longName;
 for(const subjectBoard of [undefined,b]){
  for(const name of nameSamples){
   textDraws.length=0;
   const result=await renderCardArtwork({...subject,board:subjectBoard,member:{...m,title:name}},cropped,{image:logo,warning:""},"https://example.invalid/",true);
   const inNameRow=textDraws.filter(d=>d.canvasId===canvasCount-1&&d.x===102&&d.y>=169&&d.y<187);
   assert.equal(inNameRow.length,1,"Nama hanya satu panggilan render");
   assert.equal(inNameRow[0].text,name,"Nama dan gelar utuh");
   assert(inNameRow[0].width<=183.1&&inNameRow[0].inkWidth<=183.1,"Nama masuk batas 183 unit");
   const size=Number.parseFloat(inNameRow[0].font.match(/([0-9.]+)px/)[1]);
   assert(size<=13.01);
   if(name===nameSamples[0])assert.equal(size,13);
   else assert(size<13,"Nama panjang harus mengecil");
   if(name===nameSamples[1]&&!subjectBoard)longName=result;
   console.log("PASS one line",subjectBoard?"pengurus":"bala","font",size.toFixed(2),"actual width",inNameRow[0].width.toFixed(2));
  }
 }
 assert.equal(longName.back,single.back,"Nama tidak mengubah QR dan kartu belakang");
 const noPhoto=await renderCardArtwork({...subject,member:{...m,title:"Bala Contoh Beta",member_number:"BMS-DEMO-000002"}},"",{image:logo,warning:""},"https://example.invalid/",true);
 for(const [label,a] of Object.entries({single,linked,board,noPhoto,longName})){
   for(const side of ["front","back"]){const data=a[side];assert(data.startsWith("data:image/png;base64,"));const file=Buffer.from(data.split(",")[1],"base64");assert.equal(file.readUInt32BE(16),638);assert.equal(file.readUInt32BE(20),1016);fs.writeFileSync(path.join(output,label+"-"+side+".png"),file);}
 }
 fs.writeFileSync(path.join(output,"crop.png"),Buffer.from(crop.toDataURL().split(",")[1],"base64"));
 console.log("PASS actual canvas rendering, cropped photo transform, PNG 638x1016, four front/back sets, single-line name sizing; outputs:",output);
}finally{fs.rmSync(dir,{recursive:true,force:true});}
