import assert from "node:assert/strict";
import {build} from "esbuild";
const bundle=await build({entryPoints:["src/identity-model.ts"],bundle:true,platform:"node",format:"esm",write:false});
const {normalizedPhone,normalizedName,duplicateReasons,eligibleMain,eligibleDuplicate,boardGroup,hierarchyUnits,linkedBoardMember,publicBoardRows,demoPublicBoardFeed}=await import("data:text/javascript;base64,"+Buffer.from(bundle.outputFiles[0].text).toString("base64"));
const a={id:"a",kind:"member",title:"Bala Uji A",status:"Aktif",member_number:"BMS-TEST-1",verification_token:"token",data:{contact:"+62 812 3456 7890",email:"mock@test.example"}};
const b={id:"b",kind:"member",title:" bala   UJI A ",status:"Menunggu verifikasi",data:{contact:"081234567890",email:" MOCK@Test.Example "}};
assert.deepEqual(duplicateReasons(a,b),["Nama sama","Nomor HP sama","Email sama"]);
assert.equal(normalizedPhone(""),"");assert.equal(normalizedPhone("tidak ada"),"");
assert.equal(duplicateReasons(a,{...b,title:"Orang lain",data:{contact:"081234567890"}}).length,1);
assert(eligibleMain(a));assert(eligibleDuplicate(b));assert(!eligibleDuplicate(a));assert(!eligibleDuplicate({...b,member_number:"old"}));
const board=(position,bidang="",status="Aktif",unitName="MABES")=>({id:position,kind:"board",title:"Pengurus fiktif",status,data:{position,bidang,unitName,memberId:"a"}});
assert.equal(boardGroup(board("Ketua Dewan Pembina")),"pembina");
assert.equal(boardGroup(board("Ketua Dewan Pakar")),"pakar");
assert.equal(boardGroup(board("Wakil Ketua Umum")),"wakil");
assert.equal(boardGroup(board("Ketua Umum")),"ketua");
assert.equal(boardGroup(board("Koordinator","B11")),"bidang");
assert.equal(boardGroup(board("Ketua Bidang belum diketahui")),"lain");
assert.equal(boardGroup(board("Juru Adat")),"lain");
assert.equal(boardGroup(board("Sekretaris Dewan Pembina")),"pembina");
const groups=hierarchyUnits([board("Ketua Umum"),board("Sekretaris","","Aktif","Unit A"),board("Tersembunyi","","Nonaktif")]);
assert.equal(groups.length,2);assert.equal(groups.flatMap(x=>x[1]).length,2);
assert.equal(linkedBoardMember(board("Ketua Umum"),[a,b])?.id,"a");assert(!linkedBoardMember(board("Ketua Umum","","Nonaktif"),[a]));
assert(!linkedBoardMember({...board("Ketua Umum"),data:{memberId:"a",end:"1900-01-01"}},[a]));
assert(!linkedBoardMember(board("Ketua Umum"),[b]));
console.log("PASS identity model: matching, eligible source/canonical, role classification, unit grouping, board-link qualification.");

// Every bidang: shuffled member/coordinator order, same-rank stability, and no mutation.
const field=(id,position,code,unit="MABES",status="Aktif")=>({...board(position,code,status,unit),id,title:"Contoh "+id});
const shuffled=[];
for(let i=12;i>=1;i--){
 const code="B"+String(i).padStart(2,"0");
 shuffled.push(field(code+"-a2","Anggota",code),field(code+"-c","  kOoRdInAtOr   Bidang ",code),field(code+"-a1","ANGGOTA",code),field(code+"-w","WAKIL KOORDINATOR",code),field(code+"-other","Jabatan lain",code));
}
shuffled.push(field("unit2-a","Anggota","B01","Unit Lain"),field("unit2-c","Koordinator","B01","Unit Lain"),field("inactive","Koordinator","B01","MABES","Nonaktif"));
const before=JSON.stringify(shuffled);
const grouped=hierarchyUnits(shuffled);
const mabes=grouped.find(x=>x[0]==="MABES")[1];
const expected=[];
for(let i=1;i<=12;i++){
 const c="B"+String(i).padStart(2,"0");
 expected.push(c+"-c",c+"-w",c+"-a2",c+"-a1",c+"-other");
}
assert.deepEqual(mabes.map(x=>x.id),expected);
assert.deepEqual(grouped.find(x=>x[0]==="Unit Lain")[1].map(x=>x.id),["unit2-c","unit2-a"]);
assert.equal(JSON.stringify(shuffled),before);
assert.deepEqual(publicBoardRows([field("only","Anggota","B01")]).map(x=>x.id),["only"]);
assert.deepEqual(publicBoardRows([field("co1","Koordinator","B01"),field("a","Anggota","B01"),field("co2","Koordinator","B01")]).map(x=>x.id),["co1","co2","a"]);
assert.deepEqual(publicBoardRows([board("Juru Adat"),field("f","Koordinator","B01"),board("Ketua Umum"),board("Ketua Dewan Pembina")]).map(x=>x.id),["Ketua Dewan Pembina","Ketua Umum","f","Juru Adat"]);
console.log("PASS 2.2.5: all 12 bidang, stable equal-rank input, grouped unit, inactive exclusion, no mutation, consistent list/diagram order.");

// Demo feed uses the same KTA ordering principle as the production SQL:
// suffix is numeric and role remains more important than sequence.
const memberKta=(id,number,status="Aktif")=>({...a,id,member_number:number,status});
const one=memberKta("k1","BMS-2026-000002"),two=memberKta("k2","BMS-2026-000010"),
      three=memberKta("k3","BMS-2027-000021"),stopped=memberKta("k4","BMS-2026-000001","Nonaktif");
const linked=(id,pos,memberId,title)=>({...field(id,pos,"B01"),title,data:{...field(id,pos,"B01").data,memberId}});
const demoBoard=[linked("c","Koordinator","k3","Koordinator Uji"),linked("a10","Anggota","k2","Aaa Uji"),
 linked("a2","Anggota","k1","Zzz Uji"),linked("un","Anggota","no-id","Bbb Uji"),linked("st","Anggota","k4","Aaa Nonaktif KTA")];
const sortedFeed=demoPublicBoardFeed(demoBoard,[...demoBoard,one,two,three,stopped]);
assert.deepEqual(sortedFeed.map(x=>x.id),["a2","a10","c","st","un"]);
assert.deepEqual(hierarchyUnits(sortedFeed)[0][1].map(x=>x.id),["c","a2","a10","st","un"]);
console.log("PASS 2.2.5: KTA numeric sequence within each role, Koordinator wins over smaller KTA, inactive/unlinked fallback.");
