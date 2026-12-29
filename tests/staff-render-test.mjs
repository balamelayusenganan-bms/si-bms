import {build} from 'esbuild';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bms227-render-'));
try{
 const fixture=`import React from "react";import {renderToStaticMarkup} from "react-dom/server";import {StaffAccounts,StaffSecurity} from "./src/staff-accounts";import {RoleGuide} from "./src/operations";const go=()=>{};export const staff=renderToStaticMarkup(<StaffAccounts records={[]} go={go}/>);export const adminSecurity=renderToStaticMarkup(<StaffSecurity role="admin" onDone={go}/>);export const security=renderToStaticMarkup(<StaffSecurity role="sekretaris" onDone={go}/>);export const guide=renderToStaticMarkup(<RoleGuide role="admin" go={go}/>);`;
 const out=path.join(dir,'render.mjs');await build({stdin:{contents:fixture,resolveDir:process.cwd(),loader:'tsx'},bundle:true,platform:'node',format:'esm',outfile:out,jsx:'automatic',define:{'import.meta.env.VITE_SUPABASE_URL':'undefined','import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY':'undefined','import.meta.env.VITE_SUPABASE_ANON_KEY':'undefined','import.meta.env.VITE_TURNSTILE_SITE_KEY':'undefined'},banner:{js:"import { createRequire } from 'node:module'; const require=createRequire(import.meta.url);"}});
 const {staff,adminSecurity,security,guide}=await import(pathToFileURL(out).href);
 assert(staff.includes('Manajemen Akun Pengurus')&&staff.includes('Buat akun pengurus')&&staff.includes('Tautkan akun Auth lama')&&staff.includes('Admin dilindungi'));
 assert(adminSecurity.includes('Akun Admin Utama dilindungi')&&!adminSecurity.includes('Password saat ini'));
 assert(security.includes('Password saat ini')&&security.includes('Ubah password')&&security.includes('Ulangi password'));
 assert(guide.includes('Manajemen Akun Pengurus')&&guide.includes('Keamanan akun')&&guide.includes('Sekretaris'));
 const source=fs.readFileSync('src/main.tsx','utf8');assert(source.includes('current==="staff-accounts"&&role==="admin"'));assert(source.includes('go("admin/staff-accounts")'));
 console.log('PASS staff management and password security rendered; protected admin and guide links.');
}finally{fs.rmSync(dir,{recursive:true,force:true});}
