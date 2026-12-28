import React,{useRef,useState} from "react";
import {createRoot} from "react-dom/client";
import {BalaAccountDirectory} from "../src/bala-bulk-ui";
import type {BalaAccountRow} from "../src/bala-accounts";
import type {Entry} from "../src/model";
import "../src/styles.css";
const dir:BalaAccountRow[]=["a","b","c","d","e","f"].map((id,i)=>({member_id:id,title:"Bala Uji "+id.toUpperCase(),number:"BMS-2026-"+String(i+1).padStart(6,"0"),status:i===4?"Nonaktif":"Aktif",account_linked:i===3,account_conflict:i===5,must_change:false}));
const records:Entry[]=[{id:"u",kind:"unit",title:"Mabes",status:"Aktif",data:{},created_at:"2026-12-25"},{id:"v",kind:"unit",title:"Wilayah A",status:"Aktif",data:{},created_at:"2026-12-25"},...dir.map((r,i):Entry=>({id:r.member_id,title:r.title,kind:"member",status:r.status,created_at:"2026-12-25",data:{unitId:i%2===0?"u":"v",contact:i===2?"": "081234567890"}}))];
function App(){
 const data=useRef(dir);
 const [rows,S]=useState(dir);
 const [busy,B]=useState(false);
 const [manual,M]=useState(false);
 const [calls,C]=useState<string[]>([]);
 const reload=async()=>{S([...data.current]);return data.current};
 const create=async(p:string,id:string,mode:"social"|"private")=>{
   C(old=>[...old,id]);await new Promise(r=>setTimeout(r,500));
   if(id==="b")throw Error("Simulasi kegagalan");
   if(mode==="social"){data.current=data.current.map(r=>r.member_id===id?{...r,social_enabled:true}:r);return;}
   if(data.current.find(r=>r.member_id===id)?.account_linked)throw Error("Sudah terhubung");
   data.current=data.current.map(r=>r.member_id===id?{...r,account_linked:true,must_change:true}:r);
 };
 return <main className="mp-stack" style={{maxWidth:1100,padding:20,margin:"auto"}}>
  <h1>Akun &amp; layanan Bala — simulasi</h1>
  <div data-testid="calls">{calls.join(",")}</div>
  <BalaAccountDirectory directory={rows} records={records} demo={false} busy={busy} manualOpen={manual} onManual={()=>M(true)} onBusy={B} reload={reload} createAccount={create} revokeSocial={async()=>{}}/>
  {manual&&<button onClick={()=>M(false)}>Tutup satuan</button>}
 </main>;
}
createRoot(document.getElementById("root")!).render(<App/>);
