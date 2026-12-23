import fs from 'node:fs';
import assert from 'node:assert/strict';
const read = p => fs.readFileSync(new URL('../'+p, import.meta.url),'utf8');
const pkg = JSON.parse(read('package.json'));
const lock = JSON.parse(read('package-lock.json'));
assert.equal(pkg.version,lock.version,'Lockfile harus sesuai versi aplikasi');
assert.equal(pkg.version,lock.packages[''].version,'Lockfile root harus sesuai versi aplikasi');
assert.match(read('src/release.ts'),new RegExp('releaseVersion = "'+pkg.version.replaceAll('.','\\.')+'"'));
assert.match(read('docs/PANDUAN_RILIS.md'),new RegExp('Versi panduan ditinjau: '+pkg.version.replaceAll('.','\\.')));
assert.ok(read('public/sw.js').includes('v'+pkg.version),'Versi cache offline harus sama');
for (const path of ['src/guide.tsx','src/public-guide.tsx']) {
 const source=read(path);
 assert.ok(source.includes('releaseVersion')&&source.includes('guideUpdated'),path+' harus menampilkan versi/tanggal panduan');
}
for (const topic of ['Impor susunan pengurus dari CSV','Hubungkan pengurus hasil impor dengan data Bala','Verifikasi dan terbitkan KTA','Uji aktivasi akun pribadi dan KTA digital','Setujui koreksi profil']) assert.ok(read('src/guide.tsx').includes(topic),'Tinjau keberadaan topik '+topic);
console.log('PASS versi dan cakupan panduan; tinjauan substansi manual tetap wajib.');
