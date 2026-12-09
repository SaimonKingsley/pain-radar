"use client";
import {useState} from "react";import {ResponsiveContainer,AreaChart,Area,BarChart,Bar,XAxis,YAxis,Tooltip,CartesianGrid,ScatterChart,Scatter,ReferenceArea,ZAxis,ReferenceLine,Cell} from "recharts";import {fmt,type Metrics} from "../lib/metrics";
import {Activity, MessagesSquare, Star, CircleAlert, ArrowUpRight, Layers, Radar} from "lucide-react";
const colors=["var(--series)","#8497b1","#a58be7","#e57073","#5e9fe1","#c29346"];
export function Trend({data,keys=["count"]}:{data:Record<string,unknown>[];keys?:string[]}){return <ResponsiveContainer width="100%" height={210}><AreaChart data={data}><CartesianGrid strokeDasharray="3 4" vertical={false}/><XAxis dataKey="date" tick={{fontSize:11}}/><YAxis width={32}/><Tooltip/>{keys.map((k,i)=><Area key={k} type="monotone" dataKey={k} name={k==="count"?"Отзывы":k} stroke={colors[i]} fill={colors[i]} strokeWidth={2.5} fillOpacity={0.06}/>)}</AreaChart></ResponsiveContainer>}
function Bars({data}:{data:{name:string;count:number}[]}){return <ResponsiveContainer width="100%" height={190}><BarChart data={data}><XAxis dataKey="name" tick={{fontSize:10}}/><YAxis width={30}/><Tooltip/><Bar dataKey="count" name="Количество" fill={colors[0]} radius={[4,4,0,0]}/></BarChart></ResponsiveContainer>}
function ProblemBars({data}:{data:{name:string;count:number}[]}) {
  if (!data.length) return <p>За выбранный период в текстах не распознаны жалобы.</p>;
  const max=Math.max(...data.map(row=>row.count));
  return <div>{data.map(row=><div key={row.name} style={{marginBottom:8}}>
    <div>{row.name} · <strong>{row.count}</strong></div>
    <div style={{width:(100*row.count/max)+"%",height:6,background:colors[0],borderRadius:3}}/>
  </div>)}</div>;
}
export function overview(m:Metrics){const top=m.pains[0];return m.own.length?"За период получено "+m.own.length+" отзывов о продукте. Проанализировано "+m.analyzed+". "+(top?"Наивысший Pain Score у проблемы «"+top.title+"». Её упомянули в "+fmt(top.frequency)+"% проанализированных отзывов. "+(top.delta===null?"Предыдущая выборка отсутствует.":"Изменение доли за период: "+fmt(top.delta)+" п. п."):"В выборке пока нет выявленных проблем."):"За выбранный период отзывов нет."}
export function Overview({m,navigate}:{m:Metrics;navigate:(section:number)=>void}) {
  const [selected,setSelected]=useState("");
  const top=[...m.pains].sort((a,b)=>b.evidence.length-a.evidence.length).slice(0,5);
  const pain=m.pains.find(p=>p.title===selected)||top[0];
  const recent=[...m.own].sort((a,b)=>Date.parse(b.published)-Date.parse(a.published)).slice(0,3);
  const sentiments=["Позитивная","Нейтральная","Смешанная","Негативная"];
  const kpis=[
    {label:"Всего отзывов",value:m.own.length,hint:"О выбранном продукте",Icon:MessagesSquare},
    {label:"Средняя оценка",value:m.comparison[0].avg===null?"—":fmt(m.comparison[0].avg),hint:"По пятибалльной шкале",Icon:Star},
    {label:"Негативные отзывы",value:m.analyzed?fmt(m.negative)+"%":"—",hint:"Среди проанализированных",Icon:Activity},
    {label:"Проблемы",value:m.pains.length,hint:`Критических: ${m.critical} · Новых: ${m.fresh}`,Icon:CircleAlert}
  ];
  return <><div className="kpis">{kpis.map(({label,value,hint,Icon})=><article className="card kpi" key={label}>
    <div className="kpi-label">{label}<span><Icon size={17}/></span></div><div className="value">{value}</div><small>{hint}</small>
  </article>)}</div>
  <section className="card more-charts" aria-labelledby="detailed-analytics"><h2 id="detailed-analytics">Подробная аналитика</h2><div className="analysis-panels">
  <article><h3>Динамика отзывов</h3><Trend data={m.series}/></article><article><h3>Распределение оценок</h3><Bars data={m.ratings}/></article>
  <article><h3>Проблемы по категориям</h3><ProblemBars data={m.byCategory}/></article><article><h3>Динамика проблемы</h3>{pain?<><select aria-label="Проблема" value={pain.title} onChange={e=>setSelected(e.target.value)}>{m.pains.map(p=><option key={p.title}>{p.title}</option>)}</select><Trend data={pain.series}/></>:<p>Пока нет выявленных проблем.</p>}</article>
  <article><h3>Количество отзывов по продуктам</h3><div className="product-counts">{m.comparison.map(c=><div key={c.product}><span>{c.product}</span><strong>{c.count.toLocaleString("ru-RU")}</strong></div>)}</div></article>
  </div></section>
  <div className="overview-grid">
    <article className="card"><h2>Динамика тональности</h2><Trend data={m.series} keys={sentiments}/>
      <div className="legend">{sentiments.map((s,i)=><span key={s}><i style={{background:colors[i]}}/>{s}</span>)}</div></article>
    <article className="card"><h2><Layers size={18}/> Частые проблемы</h2><ProblemBars data={top.map(p=>({name:p.title,count:p.evidence.length}))}/>
      <button className="jump" onClick={()=>navigate(2)}>Карта проблем <ArrowUpRight size={15}/></button></article>
    <article className="card"><h2>Последние отзывы</h2>{recent.length?recent.map(r=><blockquote key={r.id}><small>{r.source} · {new Date(r.published).toLocaleDateString("ru-RU")}</small><p>{r.text}</p></blockquote>):<p>Загрузите отзывы, чтобы увидеть обратную связь по продукту.</p>}
      <button className="jump" onClick={()=>navigate(1)}>Перейти к отзывам <ArrowUpRight size={15}/></button></article>
    <article className="card"><h2><Radar size={18}/> Сводка за период</h2><p>{overview(m)}</p><button className="jump" onClick={()=>navigate(6)}>Открыть отчёты <ArrowUpRight size={15}/></button></article>
  </div>
  </>
}
export function PainMap({m,view,linked}:{m:Metrics;view:(title:string)=>void;linked:(title:string)=>string[]}){const [table,t]=useState(false),[active,a]=useState("");const p=m.pains.find(p=>p.title===active);function open(title:string){a(title);view(title)}const maxFrequency=Math.max(25,...m.pains.map(p=>Math.ceil(p.frequency/10)*10));return <div className="card map-card"><div className="row"><h2>Частота и критичность</h2><button className="push" onClick={()=>t(!table)}>{table?"Диаграмма":"Таблица"}</button></div>{!m.pains.length&&<p>Для карты нужны отзывы с выявленными проблемами.</p>}{table?<table><thead><tr>{["Проблема","Частота","Критичность","Pain Score"].map(v=><th key={v}>{v}</th>)}</tr></thead><tbody>{m.pains.map(p=><tr key={p.title}><td><button onClick={()=>open(p.title)}>{p.title}</button></td><td>{fmt(p.frequency)}%</td><td>{fmt(p.severity)}</td><td>{fmt(p.score)}</td></tr>)}</tbody></table>:<><ResponsiveContainer width="100%" height={330}><ScatterChart margin={{left:10,right:22,top:15,bottom:15}}><CartesianGrid strokeDasharray="3 5"/><XAxis type="number" dataKey="frequency" name="Частота" unit="%" domain={[0,maxFrequency]}/><YAxis label={{value:"Критичность",angle:-90,position:"insideLeft"}} type="number" dataKey="severity" name="Критичность" domain={[0,100]}/><ZAxis dataKey="mentions" range={[90,850]}/><Tooltip cursor={{strokeDasharray:"3 3"}}/>{[[0,10,70,100,"#d99d49"],[10,maxFrequency,70,100,"#e46f77"],[0,10,0,70,"#59b992"],[10,maxFrequency,0,70,"#638ed4"]].map(([x1,x2,y1,y2,color])=><ReferenceArea key={String(color)} x1={Number(x1)} x2={Number(x2)} y1={Number(y1)} y2={Number(y2)} fill={String(color)} fillOpacity={0.14}/>)}<ReferenceLine x={10}/><ReferenceLine y={70}/><Scatter name="Проблемы" data={m.pains.map(p=>({...p,mentions:p.evidence.length}))} onClick={item=>open(item.payload.title)}>{m.pains.map(p=><Cell key={p.title} fill={colors[m.categories.indexOf(p.category)%colors.length]}/>)}</Scatter></ScatterChart></ResponsiveContainer><strong>Частота проблемы, % →</strong><p>Слева внизу — низкоприоритетные, справа — массовые. Слева вверху — нишевые, справа — критические. Границы зон — 10% отзывов и 70 баллов критичности.</p></>}{p&&<article className="map-detail"><h2>{p.title}</h2><p>{p.category} · {p.mentions} упоминаний · {fmt(p.frequency)}% отзывов · Pain Score {fmt(p.score)}</p><p>Компоненты оценки: {p.parts.map((v,i)=>["Частота","Критичность","Динамика","Разрыв"][i]+" "+(v===null?"—":fmt(v))).join(" · ")}</p><Trend data={p.series}/><p>Функции: {p.features.join(", ")}. У конкурентов: {p.rivalCount} отзывов. Связанные гипотезы: {linked(p.title).join(", ")||"пока нет"}.</p>{[...new Set(p.quotes)].slice(0,5).map(q=><blockquote key={q}>«{q}»</blockquote>)}</article>}</div>}
export function Competition({m}:{m:Metrics}){return <><div className="grid">{m.comparison.map(c=><article className="card" key={c.product}><h2>{c.product}</h2><p>{c.count} отзывов · Средняя оценка {c.avg===null?"—":fmt(c.avg)}</p>{c.sample<30&&<p>Малая выборка · {c.sample} проанализировано</p>}<p>{Object.entries(c.sentiment).map(([k,v])=>k+" "+v).join(" · ")}</p><p>Сильные стороны: {c.strengths.join(" ")||"нет наблюдений"}</p><p>Частые проблемы: {c.weaknesses.join(", ")||"нет наблюдений"}</p><Trend data={c.series}/></article>)}</div><section className="card scroll matrix"><h2>Матрица различий</h2><p>Разница с собственным продуктом в процентных пунктах. Зелёный цвет означает меньшую долю жалоб у вашего продукта.</p><table><thead><tr><th>Категория</th>{m.comparison.map(c=><th key={c.product}>{c.product} · n={c.sample}</th>)}</tr></thead><tbody>{m.categories.map(cat=><tr key={cat}><td>{cat}</td>{m.comparison.map((c,i)=>{const diff=m.comparison[0].shares[cat]-c.shares[cat];return <td key={c.product} style={{background:i&&c.sample&&m.comparison[0].sample?(diff>0?"#bc62552e":diff<0?"#398a732e":"transparent"):"transparent"}}>{!c.sample||!m.comparison[0].sample?"—":i?fmt(diff)+" п. п.":fmt(c.shares[cat])+"%"}</td>})}</tr>)}</tbody></table></section></>}
