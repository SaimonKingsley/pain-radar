import test from "node:test";
import assert from "node:assert/strict";
import {draft,rice,template,opportunities} from "./hypotheses";
import {metrics} from "./metrics";
import {classify,type Review} from "./reviews";
test("RICE учитывает долю уверенности и запрещает нулевое усилие",()=>{
 const c={...template("Задержка доставки",["r"]),reach:100,impact:2,confidence:0.6,effort:3};
 assert.equal(rice(c),40);assert.ok(draft.safeParse(c).success);assert.ok(!draft.safeParse({...c,effort:0}).success);
});
test("Радар находит общую проблему конкурентов без жалоб у собственного продукта",()=>{
 const now=Date.now();const rows:Review[]=["a","b"].map(product=>({id:product,published:new Date(now).toISOString(),text:"Курьер приехал поздно",product,rating:1,source:"Сайт",author:null,analysis:classify("Курьер приехал поздно",1),status:"Готово"}));
 const m=metrics(rows,"own",["a","b"],now,30,[35,30,20,15]);const signals=opportunities(m);assert.equal(signals.length,1);assert.equal(signals[0].evidence.length,2);
});
