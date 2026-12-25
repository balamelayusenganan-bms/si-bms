import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
import { KTA_MOTTO } from "../src/kta-brand.ts";
assert.equal(KTA_MOTTO, "Satu Tanah • Satu Darah • Satu Hati");
const html = fs.readFileSync(new URL("../src/extras.tsx", import.meta.url), "utf8");
assert.match(html, /KARTU TANDA ANGGOTA[^\n]*<\/span>\s*<span className="kta-motto">\{KTA_MOTTO\}<\/span>/);
const portal = fs.readFileSync(new URL("../src/member-portal.tsx", import.meta.url), "utf8");
const ast=ts.createSourceFile("member-portal.tsx",portal,ts.ScriptTarget.ES2022,true,ts.ScriptKind.TSX);
const node=ast.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==="downloadKta");
assert(node,"downloadKta exists");
const source=node.getText(ast);
const code = ts.transpile(source, { target: ts.ScriptTarget.ES2022 });
const calls = [];
const ctx = {
  fillRect(){}, strokeRect(){},
  measureText(t){return {width:t.length*18}},
  fillText(t,x,y,max){calls.push({t,x,y,max,font:this.font,color:this.fillStyle})},
  drawImage(...args){calls.push({t:"QR DRAWN",args})},
};
let downloaded = false;
const canvas = {getContext:()=>ctx,toDataURL:()=> "data:image/png;base64,AA=="};
const anchor = {click(){downloaded = true}};
const QRCode = {toDataURL:async (link)=>{assert.equal(link,"https://example.test/#verify/test-token");return "data:image/png;base64,AA=="}};
class Image {set src(_){queueMicrotask(()=>this.onload())}}
const document = {createElement: tag=>tag==="canvas"?canvas:anchor};
const fn = new Function("KTA_MOTTO","QRCode","Image","document","base","demo", code+"\nreturn downloadKta;")(KTA_MOTTO,QRCode,Image,document,()=> "https://example.test/",false);
await fn({title:"Nama Anggota Contoh",member_number:"BMS-2026-000001",verification_token:"test-token"},"DPP");
const title = calls.find(x=>x.t==="KARTU TANDA ANGGOTA");
const motto = calls.find(x=>x.t===KTA_MOTTO);
const name = calls.find(x=>x.t==="NAMA ANGGOTA");
assert.ok(title.y < motto.y && motto.y < name.y);
assert.equal(motto.color,"#e8d28b");
assert.match(motto.font,/italic 20px/);
assert.ok(calls.some(x=>x.t==="BMS-2026-000001"));
assert.ok(calls.some(x=>x.t==="QR DRAWN"));
assert.ok(downloaded);
assert.equal(anchor.download,"KTA-BMS-2026-000001.png");
console.log("PASS KTA: semboyan di bawah judul, PNG memuat semboyan, QR dan nomor tetap.");
