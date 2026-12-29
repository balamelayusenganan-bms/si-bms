import assert from 'node:assert/strict';
import {build} from "esbuild";
const bundle=await build({entryPoints:["src/card-model.ts"],bundle:true,platform:"node",format:"esm",write:false});
const {cropGeometry,dragCrop,initialCrop,pagesOfCards,cardSubjects,filterSubjects,cardOffices,cardOfficeLabel,selectedOffice}=await import("data:text/javascript;base64,"+Buffer.from(bundle.outputFiles[0].text).toString("base64"));
const G=(w,h,c)=>cropGeometry(w,h,c,285,330);
for(const [w,h] of [[1200,800],[800,1200],[570,660]]){
 for(const rotation of [0,90,180,270]){
  const c={zoom:2,x:1,y:-1,rotation};const g=G(w,h,c);const rw=rotation%180?h:w,rh=rotation%180?w:h;
  assert(rw*g.scale>=285-1e-8&&rh*g.scale>=330-1e-8);
  assert(Math.abs(g.dx)<=g.maxX&&Math.abs(g.dy)<=g.maxY);
  const dragged=dragCrop(w,h,c,9999,-9999,285,330);assert.equal(dragged.x,g.maxX?1:0);assert.equal(dragged.y,g.maxY?-1:0);
 }
}
assert.equal(G(100,200,{...initialCrop,zoom:10}).zoom,3);
assert.deepEqual(pagesOfCards([1,2,3,4,5,6,7]),[[1,2,3],[4,5,6],[7]]);
const m=(id,status="Aktif")=>({id,kind:"member",title:"Bala "+id,status,member_number:"BMS-"+id,verification_token:"t"+id,data:{unitId:"u"}});
const unit={id:"u",kind:"unit",title:"MABES",status:"Aktif",data:{}};
const board=(id,memberId,status="Aktif",end="")=>({id,kind:"board",title:"Jabatan "+id,status,data:{memberId,position:"Ketua bidang",bidang:"B01",end}});
const records=[unit,m("1"),m("2","Nonaktif"),m("3"),board("a","1"),board("b","2"),board("c","3","Aktif","2000-01-01")];
assert.equal(cardSubjects(records,"member").length,2);
const b=cardSubjects(records,"board");assert.equal(b.length,1);assert.equal(b[0].id,"a");assert.equal(b[0].unit,"MABES");assert.equal(filterSubjects(b,"BMS-1","MABES","B01").length,1);assert.equal(filterSubjects(b,"","MABES","B02").length,0);
console.log("PASS crop geometry/rotation/drag bounds, active subject selection, unit/field filter, 3-pair A4 grouping");

const members=cardSubjects(records,"member");
assert.deepEqual(cardOfficeLabel(members.find(r=>r.id==="1")),{position:"Ketua bidang",bidang:"Sosial dan Kemasyarakatan"});
assert.deepEqual(cardOfficeLabel(members.find(r=>r.id==="3")),{position:"Anggota",bidang:""});
const roleA={...board("x","1"),data:{...board("x","1").data,position:"Sekretaris",unitId:"u",start:"2020-01-01"}};
const roleB={...board("y","1"),data:{...board("y","1").data,position:"Bendahara",unitId:"u",start:"2021-01-01"}};
const pending={...board("z","1"),data:{...board("z","1").data,start:"2999-01-01"}};
const all=cardOffices(m("1"),[...records,roleB,roleA,pending]);
assert.deepEqual(all.map(x=>x.id),["y","x","a"]);
assert.equal(selectedOffice(all,"x").position,"Sekretaris");
assert.equal(selectedOffice(all,"missing").id,"y");
assert.equal(filterSubjects(members,"Sosial","MABES","B01").length,1);
console.log("PASS ID Bala uses actual current linked job and bidang; no active role => Anggota; multi-role default and selection; member field filter.");
