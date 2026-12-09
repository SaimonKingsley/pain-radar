import {createHash} from "node:crypto";
import {z} from "zod";
import {marketplaceItem} from "./marketplace";
import {incoming, identity, type Input} from "./reviews";

export const marketplaceReviewPage = z.object({
  success: z.literal(true),
  reviews: z.array(z.unknown()),
  has_next: z.boolean()
});

const reviewSchema = z.object({
    id: z.union([z.string(), z.number()]).nullish(),
    text: z.string().nullish(),
    rating: z.coerce.number().int().min(1).max(5).nullable().catch(null),
    date: z.string().nullish(), author: z.string().nullish().catch(null)
});

export function reviewBatch(data: unknown, item: ReturnType<typeof marketplaceItem>, product: string, now = new Date()) {
  const page = marketplaceReviewPage.parse(data);
  const rows: Input[] = [];
  const seen = new Set<string>();
  let undated = 0;
  for (const entry of page.reviews) {
    const parsed = reviewSchema.safeParse(entry);
    if (!parsed.success) continue;
    const review = parsed.data;
    const text = review.text?.trim();
    if (!text || text.length < 2) continue;
    const timestamp = Date.parse(review.date ?? "");
    const dated = Number.isFinite(timestamp);
    const fallback = createHash("sha256").update(JSON.stringify([text,review.author,review.date,review.rating])).digest("hex");
    const validated = incoming.safeParse({product, source: item.source + " · " + item.sku,
      externalId: String(review.id ?? fallback), text, rating: review.rating, author: review.author ?? null,
      published: dated ? new Date(timestamp).toISOString() : now.toISOString()});
    if (!validated.success) continue;
    const row = validated.data;
    const key = identity(row);
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push(row);
    if (!dated) undated++;
  }
  return {rows, hasNext: page.has_next, undated};
}
