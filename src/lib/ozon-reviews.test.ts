import {encode} from "next-auth/jwt";
import assert from "node:assert/strict";
import test, {type TestContext} from "node:test";
import {POST} from "../app/api/marketplace/route";
import {reviewPage} from "./marketplace";

const link = "https://ozon.ru/product/чайник-4204511793/";

function request(options: {reefKey?:string; page?:number} = {}) {
  return new Request("http://localhost/api/marketplace", {
    method:"POST",
    body:JSON.stringify({link, ...options})
  });
}

function withoutProviderKeys(t: TestContext) {
  const keys = ["MPDOWN_API_KEY", "REEF_KEY"] as const;
  const previous = keys.map(key => process.env[key]);
  for (const key of keys) delete process.env[key];
  t.after(() => {
    for (const [index, key] of keys.entries()) {
      if (previous[index] === undefined) delete process.env[key];
      else process.env[key] = previous[index];
    }
  });
}

test("Ozon показывает путь восстановления, если страница отзывов перенаправляет запрос", async t => {
  withoutProviderKeys(t);
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    assert.equal(url, reviewPage(link));
    assert.equal(options.redirect, "manual");
    return new Response(null, {status:307});
  });
  const result = await POST(request());
  assert.equal(result.status, 502);
  assert.match((await result.json()).error, /откройте карточку в браузере/i);
});

test("ReefAPI импортирует запрошенную страницу Ozon с датой, оценкой и частями отзыва", async t => {
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    assert.equal(url, "https://api.reefapi.com/ozon/v1/reviews");
    assert.equal(options.method, "POST");
    assert.equal(options.redirect, "error");
    assert.equal(new Headers(options.headers).get("x-api-key"), "test-reef-key");
    assert.deepEqual(JSON.parse(String(options.body)), {sku:"4204511793", page:2});
    return Response.json({
      ok:true,
      data:{
        has_more:true,
        results:[
          {id:"review-1", sku:4204511793, text:"Удобный чайник", pros:"Быстро греется", cons:null, rating:5,
            author:"Мария", published_at:"2026-10-25T10:27:31Z"},
          {id:"review-2", sku:4204511793, text:null, pros:null, cons:"Тугая крышка", rating:3}
        ]
      }
    });
  });
  const response = await POST(request({reefKey:"test-reef-key", page:2}));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  const {rows, source, nextPage} = await response.json();
  assert.equal(source, "Ozon · 4204511793");
  assert.equal(nextPage, 3);
  assert.equal(rows[0].text, "Удобный чайник\nБыстро греется");
  assert.equal(rows[0].published, "2026-10-25T10:27:31.000Z");
  assert.equal(rows[0].author, "Мария");
  assert.equal(rows[1].text, "Тугая крышка");
});

test("MPDown загружает отзывы точного артикула Ozon и удаляет повторы между страницами", async t => {
  withoutProviderKeys(t);
  process.env.MPDOWN_API_KEY = "test-key";
  const review = {id:"one", text:"Легко мыть", rating:4, date:"2026-12-01T10:00:00Z"};
  const pages: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: URL, options: RequestInit) => {
    assert.equal(url.origin + url.pathname, "https://mpdown.ru/api/v1/reviews/4204511793");
    assert.equal(url.searchParams.get("market"), "ozon");
    assert.equal(url.searchParams.get("only_sku"), "1");
    assert.equal(url.searchParams.get("media"), "0");
    assert.equal(new Headers(options.headers).get("X-API-Key"), "test-key");
    assert.equal(options.redirect, "error");
    const page = url.searchParams.get("page")!;
    pages.push(page);
    return Response.json({
      success:true,
      reviews:page === "1" ? [review] : [review, {id:"two", text:"Крышка тугая", rating:3}],
      has_next:page === "1"
    });
  });
  assert.equal((await POST(request())).status, 401);
  assert.deepEqual(pages, []);
  const previousSecret = process.env.NEXTAUTH_SECRET;
  process.env.NEXTAUTH_SECRET = "only-for-local-tests";
  t.after(() => {
    if (previousSecret === undefined) delete process.env.NEXTAUTH_SECRET;
    else process.env.NEXTAUTH_SECRET = previousSecret;
  });
  const jwt = await encode({secret:process.env.NEXTAUTH_SECRET,token:{sub:"test-owner"}});
  const signed = request();
  signed.headers.set("cookie","next-auth.session-token="+jwt+"; __Secure-next-auth.session-token="+jwt);
  const result = await POST(signed);
  assert.equal(result.status, 200);
  const data = await result.json();
  assert.equal(data.source, "Ozon · 4204511793");
  assert.equal(data.rows[0].published, "2026-12-01T10:00:00.000Z");
  assert.deepEqual(data.rows.map((row: {externalId:string}) => row.externalId), ["one", "two"]);
  assert.equal(data.undated, 1);
  assert.equal(data.hasNext, false);
  assert.deepEqual(pages, ["1", "2"]);
});
