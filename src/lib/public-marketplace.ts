import {z} from "zod";
import {marketplaceItem} from "./marketplace";
import {ozonReviews} from "./ozon-reviews";

import {collectVariants,sellerHistory} from "./wb-feedback";

async function get(url: string, init?:RequestInit) {
  const response = await fetch(url, {...init, redirect:"manual", signal:AbortSignal.timeout(15000), cache:"no-store"});
  if (!response.ok) throw Error("Площадка не предоставила отзывы (HTTP " + response.status + ").");
  return response;
}

const ranges = z.array(z.object({host:z.string(), vol_range_from:z.number(), vol_range_to:z.number()}));
async function wildberries(sku: string, product?:string, token?:string, selected?:string) {
  const source = "Wildberries · " + sku;
  if (token && selected === sku) {
    const entries = await sellerHistory([sku], token);
    return {...collectVariants(entries, [sku], product), source, group:null, total:null, seller:true};
  }

  const vol = Math.floor(Number(sku)/100000);
  const routes = await (await get("https://cdn.wbbasket.ru/api/v3/upstreams")).json();
  const hosts = ranges.parse(routes.origin.mediabasket_route_map[0].hosts);
  const host = hosts.find(range => range.vol_range_from <= vol && range.vol_range_to >= vol)?.host;
  if (!host || !/^basket-\d+\.wbbasket\.ru$/.test(host)) throw Error("Wildberries не нашёл карточку товара.");
  const card = await (await get(`https://${host}/vol${vol}/part${Math.floor(Number(sku)/1000)}/${sku}/info/ru/card.json`)).json();
  const group = z.number().int().positive().parse(card.imt_id);
  const skus=[...new Set([sku,...z.array(z.number().int().positive()).catch([]).parse(card.colors).map(String)])];
  if(token){
    if(selected && !skus.includes(selected))throw Error("Wildberries: выбранный вариант отсутствует в карточке.");
    const entries=await sellerHistory(selected?[selected]:skus,token);
    return {...collectVariants(entries,selected?[selected]:skus,product),source,group,total:null,seller:true};
  }
  const servers = await (await get("https://feedback-bt.wildberries.ru/feedback/api/v2/host?imt=" + group)).json();
  const server = z.array(z.string()).parse(servers).find(s => /^https:\/\/feedback(?:-view-\d+|s\d+)\.wb\.ru$/.test(s));
  if (!server) throw Error("Wildberries не вернул адрес отзывов.");
  const feed = await (await get(server + "/feedbacks/v2/" + group)).json();
  const entries=z.array(z.unknown()).nullable().parse(feed.feedbacks)??[];
  const total=z.number().int().nonnegative().nullable().catch(null).parse(feed.feedbackCount);
  if(total===null || entries.length<total){
    const seen=new Set<string>();
    for(let skip=0;;){
      try {
        const res=await get(server+"/api/v1/feedbacks/site",{method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({imtId:group,skip,take:100,order:"dateDesc"})});
        const page=z.array(z.object({id:z.string()}).passthrough()).nullable().parse((await res.json()).feedbacks);
        if(!page?.length)break;
        const before=seen.size;
        for(const row of page){if(!seen.has(row.id))entries.push(row);seen.add(row.id)}
        if(before===seen.size)break;
        skip+=page.length;
      } catch {break}
    }
  }
  return {...collectVariants(entries,skus,product),source,group,total,seller:false};
}

export async function publicReviews(link: string, product?: string, token?:string, selected?:string, reefKey?:string, page?:number) {
  const item = marketplaceItem(link);
  if(item.market==="wb")return wildberries(item.sku,product,token,selected);
  if (token) throw Error("Ozon: токен продавца Wildberries подходит только для ссылок Wildberries.");
  return ozonReviews(link, item, product, reefKey, page);
}
