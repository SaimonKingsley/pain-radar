import {NextRequest} from "next/server";
import {getToken} from "next-auth/jwt";
import {z} from "zod";
import {body, allowed} from "../../../lib/http";
import {marketplaceItem} from "../../../lib/marketplace";
import {publicReviews} from "../../../lib/public-marketplace";

const query = z.object({
  token:z.string().trim().min(1).max(6000).optional(),
  selected:z.string().regex(/^\d+$/).optional(),
  link:z.string().max(2048),
  product:z.string().trim().min(1).max(120).optional(),
  reefKey:z.string().trim().regex(/^[!-~]{1,512}$/).optional(),
  page:z.number().int().min(1).max(10000).optional()
});
export async function POST(request:Request) {
  let params;
  try {
    const parsed = query.safeParse(await body(request,9000));
    if (!parsed.success && parsed.error.issues.some(issue => issue.path[0] === "reefKey")) {
      return Response.json({error:"Проверьте, что скопировали ключ ReefAPI целиком и без пробелов."},{status:400});
    }
    if (!parsed.success) throw Error();
    params = parsed.data;
    const item = marketplaceItem(params.link);
    const sharedKey = process.env.REEF_KEY?.trim() || process.env.MPDOWN_API_KEY?.trim();
    if (item.market === "ozon" && sharedKey && !params.reefKey) {
      const session = await getToken({req:new NextRequest(request.url,{headers:request.headers}),secret:process.env.NEXTAUTH_SECRET});
      if (!session?.sub) return Response.json({error:"Войдите для импорта с общим ключом или укажите свой ключ ReefAPI."},{status:401});
      if (!allowed("ozon-daily:"+session.sub,30,86400000)) return Response.json({error:"Достигнут лимит в 30 импортов с общим ключом за 24 часа."},{status:429});
    }
  } catch {
    return Response.json({error:"Вставьте полную ссылку на товар Wildberries или Ozon."},{status:400});
  }
  if (!allowed("marketplace-import",60)) return Response.json({error:"Повторите через минуту."},{status:429});
  try {
    return Response.json(await publicReviews(params.link, params.product,params.token,params.selected,params.reefKey,params.page),{headers:{"Cache-Control":"no-store"}});
  } catch (e) {
    const message = e instanceof Error && /^(Ozon|Wildberries|Площадка)/.test(e.message) ? e.message : "Площадка не предоставила данные. Попробуйте позже.";
    return Response.json({error:message},{status:502});
  }
}
