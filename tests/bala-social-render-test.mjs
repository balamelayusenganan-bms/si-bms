import assert from "node:assert/strict";
import { build } from "esbuild";
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"bms216-render-"));
try {
 const out=path.join(tmp,"test.cjs");
 await build({stdin:{contents:`
 import React from "react";
 import {renderToStaticMarkup} from "react-dom/server";
 import {SocialPortal} from "./src/bala-social";
 import {BalaAccountDirectory} from "./src/bala-bulk-ui";
 globalThis.location={origin:"https://test.example",pathname:"/"};
 const publicFeed=[{id:"1",kind:"article",title:"Berita publik"},{id:"2",kind:"member",title:"PRIVATE_RECORD_SHOULD_NOT_RENDER"},{id:"3",kind:"finance",title:"PRIVATE_IURAN_SHOULD_NOT_RENDER"}];
 exports.social=renderToStaticMarkup(React.createElement(SocialPortal,{published:publicFeed,go:()=>{},logout:()=>{}}));
 const directory=[{member_id:"x",title:"Uji Terhubung",number:"BMS-2026-000001",status:"Aktif",account_linked:true,account_conflict:false,must_change:false,social_enabled:true,social_last_login_at:null}];
 exports.directory=renderToStaticMarkup(React.createElement(BalaAccountDirectory,{directory,records:[],demo:false,busy:false,manualOpen:false,onManual:()=>{},onBusy:()=>{},reload:async()=>directory,createAccount:async()=>{},revokeSocial:async()=>{}}));
 `,resolveDir:process.cwd(),loader:"jsx"},bundle:true,platform:"node",format:"cjs",define:{"import.meta.env":"{}"},outfile:out});
 const result=createRequire(import.meta.url)(out);
 assert(result.social.includes("Ruang Sosialisasi Bala")&&result.social.includes("Berita publik"));
 assert(!result.social.includes("PRIVATE_RECORD_SHOULD_NOT_RENDER")&&!result.social.includes("PRIVATE_IURAN_SHOULD_NOT_RENDER"));
 assert(result.social.includes("tidak tersedia dengan kata sandi sosialisasi"));
 assert(result.directory.includes("Akses sosialisasi aktif")&&result.directory.includes("Cabut sosialisasi")&&result.directory.includes("Pilih semua yang belum punya akun")&&!result.directory.includes("Password sosialisasi bersama"));
 console.log("PASS 2.1.8 render: transitional public-only social, primary private collective flow, existing social revoke.");
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
