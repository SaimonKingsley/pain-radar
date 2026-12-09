"use client";
import {useEffect,useState} from "react";
import {api} from "./account";
import {download} from "../lib/reviews";
import {reportCsv,type ReportSnapshot} from "../lib/reports";
type Saved={id:string;snapshot:ReportSnapshot};
const date=(v:string)=>new Date(v).toLocaleDateString("ru-RU",{timeZone:"UTC"});
const caption=(r:ReportSnapshot)=>r.product+" · "+date(r.start)+" — "+date(r.end)+(r.synthetic?" · Синтетический проект":"");
async function pdf(r:ReportSnapshot){
 const [{default:engine},{default:fonts}]=await Promise.all([import("pdfmake/build/pdfmake"),import("pdfmake/build/vfs_fonts")]);
 const doc=engine.createPdf({info:{title:"PainRadar · "+r.product},defaultStyle:{font:"Roboto",fontSize:10},content:[{text:"PainRadar · Аналитический отчёт",fontSize:18},caption(r),...r.sections.flatMap(s=>[{text:s.heading,bold:true,fontSize:13,margin:[0,12,0,4] as [number,number,number,number]},{ul:s.lines.length?[...s.lines]:["Нет данных"]}])]},undefined,undefined,fonts);
 await new Promise<void>(resolve=>doc.download("PainRadar.pdf",resolve));
}
export function Reports({projectId,days,preview}:{projectId:string;days:number;preview:()=>ReportSnapshot}){
 const demo=projectId==="local",url="/api/projects/"+projectId+"/reports";
 const [list,setList]=useState<Saved[]>([]),[id,setId]=useState(""),[busy,setBusy]=useState(true),[error,setError]=useState("");
 const selected=list.find(v=>v.id===id);
 useEffect(()=>{let active=true;async function load(){try{const result:Saved[]=demo?JSON.parse(sessionStorage.getItem("painradar-local-reports")||"[]"):await api(url);if(active){setList(result);setId(result[0]?.id||"")}}catch{if(active)setError("Не удалось загрузить историю отчётов.")}finally{if(active)setBusy(false)}}void load();return ()=>{active=false}},[demo,url]);
 async function act(task:()=>Promise<void>){setBusy(true);setError("");try{await task()}catch{setError("Операция не завершена. Повторите попытку.")}finally{setBusy(false)}}
 async function generate(){const saved:Saved=demo?{id:crypto.randomUUID(),snapshot:preview()}:await api(url,{op:"generate",days});const next=[saved,...list].slice(0,20);if(demo)sessionStorage.setItem("painradar-local-reports",JSON.stringify(next));setList(next);setId(saved.id)}
 async function output(format:"PDF"|"CSV"|"Печать"){if(!selected)return;const r=selected.snapshot;if(format==="PDF")await pdf(r);else if(format==="CSV")download("PainRadar.csv",reportCsv(r));else window.print();if(!demo)await api(url,{op:"export",reportId:selected.id,format})}
 return <><div className="row no-print"><button className="primary" disabled={busy} onClick={()=>act(generate)}>Сформировать за {days} дней</button>{list.length>0&&<select aria-label="Сохранённые отчёты" value={id} onChange={e=>setId(e.target.value)}>{list.map((v,i)=><option key={v.id} value={v.id}>{caption(v.snapshot)} · №{list.length-i}</option>)}</select>}{selected&&(["PDF","CSV","Печать"] as const).map(f=><button key={f} disabled={busy} onClick={()=>act(()=>output(f))}>{f}</button>)}</div>{error&&<p role="alert">{error}</p>}{busy&&<p role="status">Подготовка…</p>}{selected?<article className="card report"><h2>{caption(selected.snapshot)}</h2>{selected.snapshot.sections.map(s=><section key={s.heading}><h2>{s.heading}</h2><ul>{(s.lines.length?s.lines:["Нет данных"]).map((v,i)=><li key={i}>{v}</li>)}</ul></section>)}</article>:!busy&&<p>Сформируйте первый отчёт за выбранный период.</p>}</>
}
