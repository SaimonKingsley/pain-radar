import {z} from "zod";
import {fmt, type Metrics} from "./metrics";
import type {Review} from "./reviews";

export const statuses=["Backlog","Research","Planned","In Progress","Testing","Validated","Rejected"] as const;
const field=z.string().trim().min(1).max(2000);
export const details=z.object({audience:field,solution:field,result:field,metric:field,success:field,method:field});
export const draft=z.object({title:field,problem:field,details,status:z.enum(statuses),evidence:z.array(z.string().max(200)).max(500),reach:z.number().min(0).max(1e9),impact:z.number().min(0).max(100),confidence:z.number().min(0).max(1),effort:z.number().positive().max(1e9)});
export type Draft=z.infer<typeof draft>;
export type Card=Draft&{id:string};
export function rice(d:Pick<Draft,"reach"|"impact"|"confidence"|"effort">){return d.reach*d.impact*d.confidence/d.effort}
export function template(problem:string,ids:string[]):Draft{return {title:problem?"Проверить решение: "+problem:"",problem,details:{audience:"Пользователи, столкнувшиеся с проблемой",solution:"Сравнить прототип решения с текущим сценарием",result:"Снижение доли жалоб на проблему",metric:"Доля отзывов с проблемой",success:"Снижение доли на 5 п. п. в тестовой группе",method:"Пилот с контрольной группой"},status:"Backlog",evidence:ids.slice(0,500),reach:ids.length,impact:1,confidence:0.5,effort:1}}
const experiments: Record<string, [string,string]> = {
  "Слабый или нестойкий аромат":["Уточнить дозировку и ожидаемую стойкость аромата","Дать двум группам одинаковый продукт с текущей и уточнённой инструкцией. Сравнить оценки стойкости после высыхания."],
  "Не понравился запах":["Добавить описание нот и интенсивности запаха","Показать части покупателей новую карточку товара и спросить после покупки, совпал ли аромат с ожиданиями."],
  "Слишком жидкая консистенция":["Проверить стабильность консистенции между партиями","Сопоставить образцы партий по вязкости. При выявленном разбросе испытать дополнительный контроль и сравнить долю жалоб."],
  "Повреждённая упаковка или протечка":["Испытать усиленную упаковку при доставке","Отправить сопоставимые партии в текущей и усиленной упаковке и сравнить число повреждений на 100 доставок."],
  "Жалоба на аллергическую реакцию":["Проверить доступность информации о составе до покупки","Проверить обращение с командой качества и сравнить, как быстро покупатели находят полный состав в двух вариантах карточки."],
  "Остаются пятна":["Проверить инструкцию по дозировке на разных тканях","Сравнить результат применения по текущей и уточнённой инструкции при одинаковых условиях стирки."],
  "Вещи липнут или электризуются":["Проверить эффективность на разных типах тканей","Сравнить обработанные и контрольные образцы ткани после высыхания."],
  "Несоответствие размера":["Добавить фактические замеры товара","Сравнить долю возвратов из-за размера для карточек с замерами и без них."],
  "Задержка доставки":["Показывать реалистичный интервал доставки","Проверить обещанный интервал на части заказов и сравнить долю опозданий."]
};
export function suggestedHypotheses(m:Metrics, cards:Card[]) {
  return [...m.pains].filter(p=>p.evidence.length && !cards.some(c=>c.problem===p.title))
    .sort((a,b)=>b.evidence.length-a.evidence.length).map(p=>{
      const card=template(p.title,p.evidence.map(r=>r.id));
      const [solution,method]=experiments[p.title] || [
        "Проверить, на каком этапе возникает проблема «"+p.title+"»",
        "Разобрать связанные отзывы и воспроизвести описанные ситуации. Испытать изменение на выявленном этапе."
      ];
      card.title=solution;
      card.details={...card.details,solution,method,metric:"Доля отзывов с проблемой «"+p.title+"»",
        success:"В тестовой группе доля жалоб ниже, чем в контрольной за тот же период."};
      return {card,quote:p.quotes[0]};
    });
}
export type Opportunity={problem:string;type:string;fact:string;evidence:Review[];context:string;value:string;action:string};
export function opportunities(m:Metrics):Opportunity[]{
 const found:Opportunity[]=[];
 const analyzed=m.rows.filter(r=>r.status==="Готово"&&r.analysis);
 const rivals=m.comparison.slice(1).filter(c=>c.sample);
 const titles=new Set(analyzed.flatMap(r=>r.analysis!.problems.map(p=>p.title)));
 for(const problem of titles){
  const hits=analyzed.filter(r=>r.analysis!.problems.some(p=>p.title===problem));
  const own=hits.filter(r=>r.product===m.comparison[0].product);
  const external=hits.filter(r=>r.product!==m.comparison[0].product);
  const covered=new Set(external.map(r=>r.product)).size;
  const context=rivals.length?"Упоминания у "+covered+" из "+rivals.length+" конкурентов с данными.":"Для сравнения пока нет отзывов конкурентов.";
  const add=(type:string,fact:string,evidence:Review[],value:string,action:string)=>found.push({problem,type,fact,evidence,value,action,context});
  const pain=m.pains.find(p=>p.title===problem);
  if(pain?.gap!=null&&pain.gap>0)add("Отставание от конкурентов","Доля жалоб выше на "+fmt(pain.gap)+" п. п.",[...own,...external],"Сократить разрыв в опыте пользователей","Сравнить сценарии собственного продукта и конкурента.");
  if(covered>rivals.length/2)add("Общая проблема рынка",context,external,"Предложить более удобный сценарий","Проверить альтернативное решение на пользователях конкурентов.");
  if(pain?.delta!=null&&pain.delta>=5)add("Рост жалоб","Доля выросла на "+fmt(pain.delta)+" п. п. за период.",own,"Сдержать рост жалоб","Проверить изменения продукта и источников обратной связи.");
  const unhappy=own.filter(r=>["Смешанная","Негативная"].includes(r.analysis!.sentiment));
  if(unhappy.length)add("Недовольство решением","Проблему упоминают в "+unhappy.length+" негативных или смешанных отзывах.",unhappy,"Уменьшить число неудачных сценариев","Разобрать цитаты и провести интервью.");
 }
 const requests=new Map<string,Review[]>();
 for(const r of analyzed){for(const request of new Set([...r.analysis!.needs,...r.analysis!.suggestions,...r.analysis!.problems.filter(p=>/нет |не хватает|отсутств/i.test(p.title)).map(p=>p.title)])){requests.set(request,[...(requests.get(request)||[]),r])}}
 for(const [problem,evidence] of requests)found.push({type:"Запрос функции",problem,evidence,fact:"Потребность упомянута в "+evidence.length+" отзывах.",context:"Продукты: "+[...new Set(evidence.map(r=>r.product))].join(", "),value:"Закрыть потребность пользователей",action:"Уточнить наличие функции и проверить прототип."});
 return found;
}
