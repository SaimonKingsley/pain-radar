import {z} from "zod";import {samples} from "./demo";
export const problem=z.object({title:z.string().min(1),category:z.string(),severity:z.number().min(0).max(100),quote:z.string().min(1)});
export const analysis=z.object({sentiment:z.enum(["Позитивная","Нейтральная","Негативная","Смешанная"]),category:z.string(),subcategory:z.string(),problems:z.array(problem),features:z.array(z.string()),needs:z.array(z.string()),suggestions:z.array(z.string()),positive:z.array(z.string())});
export type Analysis=z.infer<typeof analysis>&{mode:string};
export const incoming=z.object({product:z.string().trim().min(1).max(120),source:z.string().trim().min(1).max(160),published:z.iso.datetime(),rating:z.number().int().min(1).max(5).nullable(),text:z.string().trim().max(12000),author:z.string().max(200).nullable(),externalId:z.string().max(200).optional()}).refine(r=>Array.from(r.text).length>=2 || (/^Wildberries · \d+$/.test(r.source) && !!r.externalId && r.rating!==null));
export type Input=z.infer<typeof incoming>;
export type Review=Input&{id:string;analysis:Analysis|null;status:string};
const patterns=[/доставк.{0,20}опазд|курьер.{0,18}позд|не привезли вовремя|задержк.{0,12}достав/i,/поддержк.{0,40}(сутки|долго|медлен)|долго.{0,12}ответ/i,/оплат.{0,20}(не прошла|сбой)|ошибка платежа/i,/фильтр.{0,15}размер/i,/комисси/i,/поиск.{0,15}(долго|медлен)/i];
const productRules: {category:string; title:string; severity:number; match:RegExp}[] = [
  {category:"Свойства товара",title:"Слабый или нестойкий аромат",severity:45,
    match:/слабы[йм] (?:запах|аромат)|(?:запах|аромат)[а-яё]*[ ,]{1,3}(?:(?:практически|почти|вообще|совсем) )?(?:нет|слабы[йм]|еле|не (?:оста[её]тся|сохраняется|слышно|чувствуется))|нет (?:никакого )?(?:запаха|аромата)|не оставляет аромата/i},
  {category:"Свойства товара",title:"Не понравился запах",severity:40,
    match:/(?:запах|аромат) (?:мне )?не (?:очень|понравился)|неприятный (?:запах|аромат)|не понравился (?:запах|аромат)/i},
  {category:"Качество товара",title:"Слишком жидкая консистенция",severity:50,
    match:/разбавлен|(?:очень|слишком) жидк|жидк(?:ий|ая|ое) (?:очень|как вода)/i},
  {category:"Упаковка",title:"Повреждённая упаковка или протечка",severity:65,
    match:/(?:мятая|помятая|разбитая) (?:бутылка|упаковка)|бутыл[а-яё]* (?:мят|помят|протек)|(?:приш[её]л|пришла) (?:разлит|пролит)|разлитый|протекла/i},
  {category:"Использование",title:"Остаются пятна",severity:70,
    match:/(?<!не )оставля(?:ет|ют) пятна|остались пятна после/i},
  {category:"Использование",title:"Вещи липнут или электризуются",severity:55,
    match:/вещи.{0,25}липнут к телу|(?<!не )электризуются как/i},
  {category:"Переносимость",title:"Жалоба на аллергическую реакцию",severity:80,
    match:/аллергия от|вызвал[ао]? аллерги|появилась аллергия/i},
  {category:"Качество товара",title:"Поломка или брак",severity:75,
    match:/сломал(?:ся|ась|ось)|перестал[ао]? работать|приш[её]л с браком|оказал[а-яё]* бракован/i},
  {category:"Размер",title:"Несоответствие размера",severity:45,
    match:/(?<!не )маломерит|(?<!не )большемерит|размер не соответствует/i}
];
export function classify(text:string,rating:number|null):Analysis{const parts=text.split(/(?<=[.!?])\s+|,\s*(?:но|а)\s+/iu);const problems:Analysis["problems"]=samples.flatMap(([category,title,,severity],i)=>{const quote=parts.find(p=>patterns[i].test(p));return quote?[{category,title,severity,quote}]:[]});for (const {category,title,severity,match} of productRules) {
  const quote=parts.find(part=>match.test(part));
  if(quote) problems.push({category,title,severity,quote});
}
const positive=parts.filter(p=>/удобн|понравил|быстро|вовремя|отличн/i.test(p)&&!problems.some(problem=>problem.quote===p));return {mode:"Локальные правила",sentiment:problems.length?(positive.length?"Смешанная":"Негативная"):positive.length||(rating??0)>=4?"Позитивная":rating!==null&&rating<3?"Негативная":"Нейтральная",category:problems[0]?.category??"Общее",subcategory:problems[0]?.title??"Общее",problems,features:[...new Set(problems.map(p=>p.category))],positive,needs:parts.filter(p=>/хочу|хотел|нужен/i.test(p)),suggestions:parts.filter(p=>/добавьте|предлагаю/i.test(p))}}
export function identity(r:Input){return JSON.stringify([r.product,r.source,...(r.externalId?[r.externalId]:[r.published.slice(0,10),r.text.toLowerCase().replace(/\s+/g," ").trim(),r.author||""])])}
export function csv(rows:unknown[][]){return "\uFEFF"+rows.map(row=>row.map(v=>{let s=String(v??"");if(/^\s*[=@+\-\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}).join(";")).join("\r\n")}
export function download(name:string,content:string){const url=URL.createObjectURL(new Blob([content],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
