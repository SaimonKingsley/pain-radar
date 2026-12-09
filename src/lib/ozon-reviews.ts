import {z} from "zod";
import {marketplaceItem, reviewPage} from "./marketplace";
import {marketplaceReviewPage, reviewBatch} from "./marketplace-import";

type Item = ReturnType<typeof marketplaceItem>;

const reefResponse = z.object({
  ok:z.literal(true),
  data:z.object({
    has_more:z.boolean(),
    results:z.array(z.object({
      id:z.union([z.string(), z.number()]),
      text:z.string().nullish().catch(null),
      pros:z.string().nullish().catch(null),
      cons:z.string().nullish().catch(null),
      rating:z.number().nullish().catch(null),
      published_at:z.string().nullish().catch(null),
      author:z.string().nullish().catch(null)
    })).max(30)
  })
});

async function reefReviews(item: Item, product: string, key: string, page: number) {
  const response = await fetch("https://api.reefapi.com/ozon/v1/reviews", {
    method:"POST",
    headers:{"Content-Type":"application/json", "X-API-Key":key},
    body:JSON.stringify({sku:item.sku, page}),
    redirect:"error",
    cache:"no-store",
    signal:AbortSignal.timeout(30000)
  }).catch(() => { throw Error("Ozon: ReefAPI не ответил вовремя или соединение прервалось."); });
  if (response.status === 401 || response.status === 403) throw Error("Ozon: ReefAPI отклонил ключ. Проверьте ключ в личном кабинете ReefAPI.");
  if (response.status === 402 || response.status === 429) throw Error("Ozon: исчерпан лимит ReefAPI. Проверьте баланс и ограничения ключа.");
  if (response.status === 404) throw Error("Ozon: ReefAPI не нашёл товар или страницу отзывов.");
  if (!response.ok) throw Error("Ozon: ReefAPI временно не загрузил отзывы (HTTP " + response.status + ").");

  const parsed = reefResponse.safeParse(await response.json().catch(() => null));
  if (!parsed.success) throw Error("Ozon: ReefAPI вернул данные в неожиданном формате.");
  const {results, has_more:hasMore} = parsed.data.data;
  const reviews = results.map(row => ({
    id:row.id,
    text:[...new Set([row.text,row.pros,row.cons].map(part => part?.trim()).filter(Boolean))].join("\n"),
    rating:row.rating,
    date:row.published_at,
    author:row.author
  }));
  return {
    ...reviewBatch({success:true, reviews, has_next:hasMore}, item, product),
    nextPage:hasMore && page < 10000 ? page + 1 : undefined
  };
}

function structuredReviews(value: unknown): Record<string, unknown>[] {
  if (!value || typeof value !== "object") return [];
  if (Array.isArray(value)) return value.flatMap(structuredReviews);
  const record = value as Record<string, unknown>;
  const type = record["@type"];
  if ((type === "Review" || (Array.isArray(type) && type.includes("Review"))) && typeof record.reviewBody === "string") {
    const rating = z.object({ratingValue:z.coerce.number()}).safeParse(record.reviewRating);
    const author = z.object({name:z.string()}).safeParse(record.author);
    return [{
      id:typeof record["@id"] === "string" ? record["@id"] : undefined,
      text:record.reviewBody,
      date:typeof record.datePublished === "string" ? record.datePublished : null,
      rating:rating.success ? rating.data.ratingValue : null,
      author:typeof record.author === "string" ? record.author : author.data?.name
    }];
  }
  return [record["@graph"], record.review, record.mainEntity].flatMap(structuredReviews);
}

async function directReviews(link: string, item: Item, product: string) {
  const page = await fetch(reviewPage(link), {redirect:"manual", signal:AbortSignal.timeout(8000), cache:"no-store"});
  if (!page.ok) {
    throw Error("Ozon не открыл отзывы для автоматической загрузки. Подключите ReefAPI или откройте карточку в браузере.");
  }
  const html = await page.text();
  const reviews = [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].flatMap(match => {
    try {return structuredReviews(JSON.parse(match[1]));} catch {return [];}
  });
  const result = reviewBatch({success:true, reviews, has_next:false}, item, product);
  if (!result.rows.length) throw Error("Ozon не передал тексты отзывов. Подключите ReefAPI или откройте карточку в браузере.");
  return result;
}

const maxPages = 10;

async function providerReviews(item: Item, product: string, key: string) {
  const signal = AbortSignal.timeout(15000);
  const reviews: unknown[] = [];
  let hasNext = true;
  for (let page = 1; page <= maxPages; page++) {
    try {
      const url = new URL("/api/v1/reviews/" + item.sku, "https://mpdown.ru");
      url.search = new URLSearchParams({market:"ozon", page:String(page), media:"0", only_sku:"1"}).toString();
      const response = await fetch(url, {headers:{"X-API-Key":key}, redirect:"error", cache:"no-store", signal});
      if (response.status === 401) throw Error("Ozon: MPDown отклонил ключ или подписка закончилась.");
      if (response.status === 404) throw Error("Ozon: MPDown не нашёл этот артикул.");
      if (!response.ok) throw Error("Ozon: MPDown временно не загрузил отзывы (HTTP " + response.status + ").");
      const batch = marketplaceReviewPage.parse(await response.json());
      reviews.push(...batch.reviews);
      hasNext = batch.has_next;
      if (!hasNext) break;
    } catch (error) {
      if (reviews.length) break;
      if (error instanceof Error && error.message.startsWith("Ozon:")) throw error;
      throw Error("Ozon: MPDown не вернул данные в ожидаемом формате или не ответил вовремя.");
    }
  }
  return reviewBatch({success:true, reviews, has_next:hasNext}, item, product);
}

export async function ozonReviews(link: string, item: Item, product?: string, reefKey?: string, page = 1) {
  const source = item.source + " · " + item.sku;
  const name = product || source;
  const reef = reefKey || process.env.REEF_KEY?.trim();
  if (reef) return {...await reefReviews(item, name, reef, page), source};
  if (page !== 1) throw Error("Ozon: подключите ReefAPI, чтобы загружать следующие страницы.");
  const key = process.env.MPDOWN_API_KEY?.trim();
  const result = key ? await providerReviews(item, name, key) : await directReviews(link, item, name);
  return {...result, source};
}
