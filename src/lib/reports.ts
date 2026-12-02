import {fmt, type Metrics} from "./metrics";
import {opportunities,rice,type Card} from "./hypotheses";
import {csv} from "./reviews";

export interface ReportSnapshot {
 product:string;
 start:string;
 end:string;
 synthetic:boolean;
 sections:{heading:string;lines:string[]}[];
}
export function makeReport(m:Metrics,cards:Card[],days:number,end:number,synthetic:boolean):ReportSnapshot {
 const own=m.comparison[0];
 const relevant=new Set(m.rows.map(r=>r.id));
 const hypotheses=cards.filter(c=>c.evidence.some(id=>relevant.has(id))).sort((a,b)=>rice(b)-rice(a));
 const sources=new Map<string,number>();
 for(const r of m.rows)sources.set(r.source,(sources.get(r.source)||0)+1);
 const top=m.pains[0];
 return {product:own.product,start:new Date(end-days*86400000).toISOString(),end:new Date(end).toISOString(),synthetic,sections:[
 {heading:"Executive Summary",lines:[own.count?"В выборке "+own.count+" отзывов о продукте. "+(top?"Наибольший Pain Score у проблемы «"+top.title+"».":"Выявленных проблем пока нет."):"За выбранный период отзывов о продукте нет."]},
 {heading:"Ключевые показатели",lines:["Отзывы · "+own.count,"Средняя оценка · "+(own.avg===null?"—":fmt(own.avg)),"Негативные отзывы · "+(m.analyzed?fmt(m.negative)+"%":"—"),"Выявлено проблем · "+m.pains.length,"Критические · "+m.critical,"Новые · "+m.fresh]},
 {heading:"Основные проблемы",lines:m.pains.map(p=>p.title+" · "+p.evidence.length+" отзывов · Pain Score "+fmt(p.score))},
 {heading:"Динамика проблем",lines:m.pains.map(p=>p.title+" · "+(p.delta===null?"нет предыдущей выборки":fmt(p.delta)+" п. п. к предыдущему периоду"))},
 {heading:"Конкурентный анализ",lines:m.comparison.map(c=>c.product+" · "+c.count+" отзывов · "+c.sample+" проанализировано · средняя оценка "+(c.avg===null?"—":fmt(c.avg))).concat(m.pains.filter(p=>p.gap!==null).map(p=>p.title+" · разница долей жалоб "+fmt(p.gap!)+" п. п."))},
 {heading:"Возможности роста",lines:opportunities(m).map(o=>o.type+" · "+o.problem+". "+o.fact+" Предполагаемая ценность: "+o.value+". "+o.action)},
 {heading:"Рекомендуемые гипотезы",lines:hypotheses.filter(c=>!["Rejected","Validated"].includes(c.status)).map(c=>c.title+" · RICE "+fmt(rice(c))+" · "+c.details.method)},
 {heading:"Ограничения анализа",lines:["Проанализировано "+m.analyzed+" из "+own.count+" отзывов о продукте. Pain Score — внутренняя эвристика. Отзывы отражают опыт авторов выборки.",...(synthetic?["Проект включает синтетические данные MarketPro."]:[]),...m.comparison.filter(c=>c.sample<30).map(c=>"Малая выборка: "+c.product+" · "+c.sample)]},
 {heading:"Источники данных",lines:Array.from(sources,([source,count])=>source+" · "+count+" отзывов")}
 ]};
}
export function reportCsv(r:ReportSnapshot){return csv([["Продукт","Начало периода","Конец периода","Синтетический проект","Раздел","Содержание"],...r.sections.flatMap(s=>(s.lines.length?s.lines:["Нет данных"]).map(line=>[r.product,r.start,r.end,r.synthetic?"Да":"Нет",s.heading,line]))])}
