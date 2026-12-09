"use client";
import {useEffect,useState} from "react";
import {Radar,LayoutDashboard,MessagesSquare,ChartScatter,Users,Lightbulb,Columns3,FileText,Database,Settings,Sun,Moon,Bell} from "lucide-react";
import {classify,identity,type Input,type Analysis,type Review} from "../lib/reviews";
import {Account,api,type Project} from "../components/account";import {Importer} from "../components/importer";import {ReviewTable} from "../components/review-table";
import {day,metrics} from "../lib/metrics";import {Overview,PainMap,Competition} from "../components/analytics";import {Weights,Rival} from "../components/preferences";
import {MarketplaceReviews} from "../components/marketplace-reviews";
import {Reports} from "../components/reports";import {makeReport} from "../lib/reports";
import {ProductTools} from "../components/product-tools";
import {type Card} from "../lib/hypotheses";
function refreshLocalAnalysis(rows: Review[]) {
  return rows.map(row => row.analysis?.mode === "Локальные правила"
    ? {...row, analysis:classify(row.text,row.rating)} : row);
}
function storedRows(): Review[] {
  try {
    const current = sessionStorage.getItem("painradar-local-rows");
    if (current) return refreshLocalAnalysis(JSON.parse(current));
    const previous: Review[] = JSON.parse(sessionStorage.getItem("painradar-demo") || "[]");
    return previous.filter(r => !r.id.startsWith("marketpro-v1-") && !(r.source === "Тестовый импорт" && r.externalId?.startsWith("demo-import-")))
      .map(r => ({...r, product: r.source.match(/^(Ozon|Wildberries) · [0-9]+$/)?.[0] || "Мои отзывы"}));
  } catch { return []; }
}
function storedCards(): Card[] {
  try {return JSON.parse(sessionStorage.getItem("painradar-local-cards") || "[]");} catch {return [];}
}
type OverviewFilter = {source: string | null; groups: Record<string, string[]>};
function storedOverview(projectId: string): OverviewFilter {
  try {
    const saved = JSON.parse(sessionStorage.getItem("painradar-groups-" + projectId) || "{}");
    const groups = Object.fromEntries(Object.entries(saved || {}).filter((entry): entry is [string, string[]] =>
      Array.isArray(entry[1]) && entry[1].every(member => typeof member === "string")));
    return {groups, source:sessionStorage.getItem("painradar-overview-" + projectId)};
  } catch {
    return {groups:{}, source:null};
  }
}
const sections=["Обзор","Отзывы","Карта проблем","Конкуренты","Возможности роста","Гипотезы","Отчеты","Источники данных","Настройки"];
const icons=[LayoutDashboard,MessagesSquare,ChartScatter,Users,Lightbulb,Columns3,FileText,Database,Settings];
const localProject:Project={id:"local",name:"Мои отзывы",industry:"",competitors:[],synthetic:false,weights:[35,30,20,15]};
export default function Page(){const [section,setSection]=useState(0),[days,setDays]=useState(90);const [project,setProject]=useState(localProject),[rows,setRows]=useState<Review[]>([]),[notice,setNotice]=useState(""),[bell,setBell]=useState(false),[today,setToday]=useState(0);
const [overviewFilter,setOverviewFilter]=useState<OverviewFilter>({source:null, groups:{}});
const {groups}=overviewFilter;
function selectOverviewSource(source:string,members?:string[]) {
  const nextGroups=members ? {...groups,[source]:members} : groups;
  setOverviewFilter({source,groups:nextGroups});
  if(members) sessionStorage.setItem("painradar-groups-"+project.id,JSON.stringify(nextGroups));
  sessionStorage.setItem("painradar-overview-"+project.id,source);
}
const [cards,setCards]=useState<Card[]>([]);
const offline=project.id==="local",base="/api/projects/"+project.id;
async function switchTo(p:Project|null){try{if(!p){setOverviewFilter(storedOverview(localProject.id));setProject(localProject);setCards(storedCards());setRows(storedRows());return}const data=await api("/api/projects/"+p.id);setToday(Date.now());setProject(data);setOverviewFilter(storedOverview(data.id));setCards(data.hypotheses);setRows(refreshLocalAnalysis(data.reviews))}catch(e){setNotice((e as Error).message)}}
useEffect(()=>{void Promise.resolve().then(()=>{setToday(Date.now());setOverviewFilter(storedOverview(localProject.id));setRows(storedRows());setCards(storedCards())})},[]);
function persist(list:Review[]){sessionStorage.setItem("painradar-local-rows",JSON.stringify(list));setToday(Date.now());setRows(list)}
const end=today;
const canShowAllTime=section===0 || section===1;
const period=days || (canShowAllTime
  ? rows.reduce((duration,row)=>Math.max(duration,Math.floor((end-Date.parse(row.published))/day)+1),1)
  : 90);
const filtered=rows.filter(r=>Date.parse(r.published)>end-period*day && Date.parse(r.published)<=end);
const products=offline ? [...new Set([...rows.map(r=>r.product),...project.competitors])] : [project.name,...project.competitors];
const m=metrics(rows,products[0]||project.name,products.slice(1),end,period,project.weights);
const marketSources=[...new Set(rows.map(r=>r.source).filter(source=>/^(Ozon|Wildberries) · [0-9]+$/.test(source)))];
const overviewSource=overviewFilter.source ?? (offline ? marketSources.at(-1) : "") ?? "";
const overviewRows=overviewSource ? rows.filter(r=>r.source===overviewSource || groups[overviewSource]?.includes(r.source)).map(r=>({...r,product:overviewSource})) : rows;
const overviewMetrics=overviewSource ? metrics(overviewRows,overviewSource,[],end,period,project.weights) : m;
async function weights(v:number[]){if(!offline)await api(base+"/settings",{op:"weights",weights:v});setProject({...project,weights:v})}
async function rival(name:string){if(!name||[project.name,...project.competitors].includes(name))throw Error("Название уже используется.");if(!offline)await api(base+"/settings",{op:"competitor",name});setProject({...project,competitors:[...project.competitors,name]})}
async function save(items:Input[]){if(offline){const seen=new Set(rows.map(identity));persist([...rows,...items.filter(r=>!seen.has(identity(r))).map(r=>({...r,id:crypto.randomUUID(),analysis:classify(r.text,r.rating),status:"Готово"}))]);setNotice("Отзывы обработаны локальными правилами")}else{let count=0;for(let i=0;i<items.length;i+=40){const result=await api(base+"/reviews",{op:"import",rows:items.slice(i,i+40)});count+=result.count;}await switchTo(project);setNotice("Загружено отзывов: "+count+". Выберите строки в разделе «Отзывы» для анализа.")}}
async function remove(ids:string[]){if(offline)persist(rows.filter(r=>!ids.includes(r.id)));else{for(let i=0;i<ids.length;i+=500)await api(base+"/reviews",{op:"delete",ids:ids.slice(i,i+500)});await switchTo(project)}}
async function run(ids:string[]){if(offline){persist(rows.map(r=>ids.includes(r.id)?{...r,status:"Готово",analysis:classify(r.text,r.rating)}:r));setNotice("Локальная классификация завершена")}else{let failed=0;for(let i=0;i<ids.length;i+=5){setNotice("Обработано "+i+" из "+ids.length);failed+=(await api(base+"/reviews",{op:"analyze",ids:ids.slice(i,i+5)})).failed}await switchTo(project);setNotice("Обработано "+ids.length+" · Ошибок "+failed)}}
async function edit(id:string,result:Analysis){if(offline)persist(rows.map(r=>r.id===id?{...r,analysis:result,status:"Готово"}:r));else{await api(base+"/reviews",{op:"edit",id,result});await switchTo(project)}}
const [compactNav,setCompactNav]=useState(false);
useEffect(()=>{
  const header=document.querySelector(".workspace > header");
  if (!header) return;
  const observer=new IntersectionObserver(([entry])=>{
    setCompactNav(!entry.isIntersecting && entry.boundingClientRect.bottom<=0);
  });
  observer.observe(header);
  return ()=>observer.disconnect();
},[]);
function toggleTheme() {
  const root = document.documentElement;
  const theme = root.dataset.theme === "dark" ? "light" : "dark";
  root.dataset.theme = theme;
  try { localStorage.setItem("painradar-theme",theme); } catch {}
}
return <div className="shell"><div className="workspace"><header>
<div className="brand"><span><Radar size={24}/></span>PainRadar</div>
<Account onProject={switchTo}/>{project.synthetic&&<span className="pill">Синтетические данные</span>}<select className="push" aria-label="Период анализа" value={canShowAllTime?days:days||90} onChange={e=>setDays(+e.target.value)}>{canShowAllTime&&<option value={0}>За всё время</option>}{[7,30,90,365].map(n=><option key={n} value={n}>{n} дней</option>)}</select><button aria-label="Уведомления" onClick={()=>setBell(!bell)}><Bell size={17}/></button><button aria-label="Сменить тему" onClick={toggleTheme}><Sun className="sun" size={18}/><Moon className="moon" size={18}/></button><button className="settings-button" title="Настройки" aria-label="Настройки" aria-current={section===8?"page":undefined} onClick={()=>setSection(8)}><Settings size={18} aria-hidden="true"/></button>
</header><div className="sticky-nav" data-compact={compactNav}>
{[false,true].map(iconsOnly=><nav key={String(iconsOnly)} className={"section-nav "+(iconsOnly?"icon-nav":"label-nav")} aria-label="Основная навигация" inert={iconsOnly!==compactNav}>
  {sections.slice(0,8).map((name,index)=>{
    const Icon=icons[index];
    return <button key={name} title={iconsOnly?name:undefined} aria-label={name} onClick={()=>setSection(index)} aria-current={index===section?"page":undefined} className={index===section?"active":""}><Icon size={18} aria-hidden="true"/>{!iconsOnly&&name}</button>
  })}
</nav>)}</div><main>{(notice||bell)&&<p className="notice" role="status">{notice||"Новых уведомлений нет"}</p>}<h1>{sections[section]}</h1>{(section===0 || section===1) && <MarketplaceReviews compact={section===0} onLoaded={selectOverviewSource} fromLink={offline} key={`marketplace-${project.id}`} products={products.length ? products : [project.name]} save={save}/>}{section===0?<>{(marketSources.length>0 || overviewSource)&&<label>Товар в обзоре<select value={overviewSource} onChange={event=>selectOverviewSource(event.target.value)}><option value="">Обзор проекта</option>{[...new Set([...Object.keys(groups),...marketSources,overviewSource])].filter(Boolean).map(source=><option key={source}>{source}</option>)}</select></label>}<Overview m={overviewMetrics} navigate={setSection}/></>:section===2?<PainMap m={m} linked={title=>cards.filter(c=>c.problem===title).map(c=>c.title)} view={title=>{if(!offline)void api(base+"/settings",{op:"pain_viewed",title}).catch(e=>setNotice(e.message))}}/>:section===6?<Reports key={project.id} projectId={project.id} days={period} preview={()=>makeReport(m,cards,period,end,project.synthetic)}/>:section===4||section===5?<ProductTools key={project.id} section={section} m={m} rows={rows} cards={cards} projectId={project.id} openBoard={()=>setSection(5)} update={list=>{if(offline)sessionStorage.setItem("painradar-local-cards",JSON.stringify(list));setCards(list)}}/>:section===3?<><Rival save={rival}/><Competition m={m}/></>:section===8?<Weights key={project.id} weights={project.weights} save={weights}/>:section===1?<ReviewTable key={project.id} rows={filtered} {...{remove,run,edit}}/>:section===7?<Importer key={project.id} products={products.length ? products : [project.name]} rows={rows} save={save}/>:<div className="card"><small>Отзывы за период</small><div className="value">{filtered.length}</div></div>}</main></div></div>}
