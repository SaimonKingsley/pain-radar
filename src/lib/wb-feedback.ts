import {z} from "zod";
import type {Input} from "./reviews";

export const wbEntry = z.object({
  id:z.string().min(1), nmId:z.coerce.string().optional(), productDetails:z.object({nmId:z.coerce.string()}).optional(),
  createdDate:z.string(), productValuation:z.number().int().min(1).max(5), color:z.string().nullish(),
  text:z.string().nullish(), pros:z.string().nullish(), cons:z.string().nullish()
});

export function collectVariants(entries:unknown[], skus:string[], product?:string) {
  const variants=new Map(skus.map(sku=>[sku,{sku,color:"",count:0}]));
  const rows:Input[]=[];
  const seen=new Set<string>();
  let invalid=0;
  for(const entry of entries){
    const parsed=wbEntry.safeParse(entry);
    if(!parsed.success){invalid++;continue}
    const f=parsed.data;
    const sku=f.nmId ?? f.productDetails?.nmId;
    const date=Date.parse(f.createdDate);
    const text=[f.text,f.pros,f.cons].map(v=>v?.trim()).filter(Boolean).join("\n");
    if(!sku || !/^\d+$/.test(sku) || !Number.isFinite(date) || text.length>12000){invalid++;continue}
    if(seen.has(f.id))continue;
    seen.add(f.id);
    const v=variants.get(sku) ?? {sku,color:"",count:0};
    v.color ||= f.color?.trim() || "";
    v.count++;
    variants.set(sku,v);
    const source="Wildberries · "+sku;
    rows.push({product:product||source,source,published:new Date(date).toISOString(),rating:f.productValuation,
      text,externalId:f.id,author:null});
  }
  return {rows,variants:[...variants.values()],invalid};
}

export async function sellerHistory(skus:string[], token:string) {
  const entries:unknown[]=[];
  for(const sku of skus){
    for(const mode of ["false","true","archive"]){
      const seen=new Set<string>();
      const take=5000;
      for(let skip=0;;skip+=take){
        const url=new URL("https://feedbacks-api.wildberries.ru/api/v1/feedbacks"+(mode==="archive"?"/archive":""));
        url.search=new URLSearchParams({nmId:sku,take:String(take),skip:String(skip),order:"dateAsc"}).toString();
        if(mode!=="archive")url.searchParams.set("isAnswered",mode);
        const res=await fetch(url,{headers:{Authorization:token},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(30000)});
        if(!res.ok)throw Error("Wildberries: API продавца вернул HTTP "+res.status+". Проверьте доступ к отзывам и лимит запросов.");
        const data=z.object({error:z.literal(false),data:z.object({feedbacks:z.array(z.object({id:z.string()}).passthrough()).nullable()})}).parse(await res.json());
        const page=data.data.feedbacks??[];
        const size=seen.size;
        for(const row of page){
          if(!seen.has(row.id))entries.push(row);
          seen.add(row.id);
        }
        await new Promise(resolve=>setTimeout(resolve,350));
        if(page.length<take)break;
        if(size===seen.size)throw Error("Wildberries повторил страницу. Получение истории прервано.");
      }
    }
  }
  return entries;
}
