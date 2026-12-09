import test from "node:test";
import assert from "node:assert/strict";
import {collectVariants,sellerHistory} from "./wb-feedback";
import {incoming} from "./reviews";
import {POST} from "../app/api/marketplace/route";

const base={createdDate:"2026-12-01T10:00:00Z",productValuation:5};
test("Объединяет варианты по артикулу, сохраняет оценки и исключает повтор одного отзыва",()=>{
  const entry={...base,id:"first",nmId:123,color:"синий",text:""};
  const result=collectVariants([entry,entry,{...base,id:"second",productDetails:{nmId:124},pros:"Удобно"}],["123","124","125"]);
  assert.deepEqual(result.variants.map(v=>v.count),[1,1,0]);
  assert.equal(result.rows[0].text,"");
  assert.ok(result.rows.every(r=>incoming.safeParse(r).success));
  assert.equal(result.rows[1].source,"Wildberries · 124");
});
test("Читает следующие страницы, обработанные отзывы и архив продавца",async t=>{
  const calls:string[]=[];
  t.mock.method(globalThis,"fetch",async (address:URL)=>{
    const mode=address.searchParams.get("isAnswered")??"archive";
    const skip=address.searchParams.get("skip");
    calls.push(mode+"-"+skip);
    const n=mode==="false"&&skip==="0"?5000:1;
    return Response.json({error:false,data:{feedbacks:Array.from({length:n},(_,i)=>({...base,productDetails:{nmId:123},id:mode+skip+"-"+i}))}});
  });
  const result=await sellerHistory(["123"],"test-token");
  assert.deepEqual(calls,["false-0","false-5000","true-0","archive-0"]);
  assert.equal(result.length,5003);
});

test("История артикула из ссылки загружается напрямую из API продавца", async t => {
  const calls:string[] = [];
  t.mock.method(globalThis, "fetch", async (url:URL, init:RequestInit) => {
    assert.equal(url.hostname, "feedbacks-api.wildberries.ru");
    assert.equal(url.searchParams.get("nmId"), "123");
    assert.equal(new Headers(init.headers).get("Authorization"), "test-token");
    const mode = url.searchParams.get("isAnswered") ?? "archive";
    calls.push(mode);
    return Response.json({error:false, data:{feedbacks:[{...base, id:mode, productDetails:{nmId:123}}]}});
  });

  const response = await POST(new Request("http://localhost/api/marketplace", {
    method:"POST",
    body:JSON.stringify({link:"https://www.wildberries.ru/catalog/123/detail.aspx", selected:"123", token:"test-token"})
  }));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  const result = await response.json();
  assert.equal(result.source, "Wildberries · 123");
  assert.deepEqual(result.rows.map((row: {externalId:string}) => row.externalId), ["false", "true", "archive"]);
  assert.deepEqual(calls, ["false", "true", "archive"]);
});
