import assert from 'node:assert/strict';
import {build} from "esbuild";
const bundle=await build({entryPoints:["src/card-model.ts"],bundle:true,platform:"node",format:"esm",write:false});
const {cropGeometry,dragCrop,initialCrop,pagesOfCards,cardSubjects,filterSubjects}=await import("data:text/javascript;base64,"+Buffer.from(bundle.outputFiles[0].text).toString("base64"));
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
