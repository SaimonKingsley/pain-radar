export const competitors = ["Лавка Плюс","КупиДом","Товарика"];
export const samples = [
 ["Доставка","Задержка доставки","Курьер приехал поздно, пришлось менять планы.",85],
 ["Поддержка","Долгое ожидание ответа","Поддержка отвечает только через сутки.",75],
 ["Надёжность","Сбой оплаты","Оплата не прошла с первого раза.",90],
 ["Функциональность","Нет фильтра размеров","Хочу фильтр по размеру в каталоге.",45],
 ["Цена","Скрытая комиссия","Комиссию показали только перед оплатой.",65],
 ["Производительность","Медленный поиск","Поиск долго загружается.",55],
] as const;
export function demo(now = new Date()){
 let seed=97;
 const random=()=>((seed=seed*16807%2147483647)/2147483647);
 return Array.from({length:720},(_,i)=>{
 const age=Math.floor(random()*90), product=[ "MarketPro","MarketPro","MarketPro",...competitors][i%6];
 const item=random()<0.45?(age<30?samples[0]:samples[1]):samples[Math.floor(random()*samples.length)];
 const good=random()<0.48, mixed=!good&&random()<0.3;
 const prefix=["Заказывал книги.","Выбирала подарок.","Покупаю здесь для дома.","Оформлял заказ вечером.","Сравнила несколько магазинов."][i%5];
 const praise=["Удобно выбирать товары.","Заказ пришёл вовремя.","Понравилась упаковка.","Всё прошло быстро."][i%4];
 return {product,source:["Приложение","Сайт","Опрос"][i%3],published:new Date(now.getTime()-age*86400000-i*60000),rating:good?4+i%2:mixed?3:1+i%2,text:[prefix,good||mixed?praise:"",good?"":item[2]].filter(Boolean).join(" "),author:null,fingerprint:"marketpro-v1-"+i,status:"Готово",analysis:{mode:"Синтетические данные",sentiment:good?"Позитивная":mixed?"Смешанная":"Негативная",category:good?"Удобство":item[0],problems:good?[]:[{title:item[1],category:item[0],severity:item[3],quote:item[2]}],features:good?[]:[item[0]],needs:[],suggestions:[],positive:good||mixed?[praise]:[]}};
 });
}
