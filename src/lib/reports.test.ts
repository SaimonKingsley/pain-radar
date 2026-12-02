import test from "node:test";
import assert from "node:assert/strict";
import {metrics} from "./metrics";
import {makeReport,reportCsv} from "./reports";
import {classify,type Review} from "./reviews";
import {template} from "./hypotheses";

test("Отчёт ограничивает источники и гипотезы выбранным периодом",()=>{
 const end=Date.UTC(2026,11,2);
 const row:Review={id:"current",product:"MarketPro",text:"Курьер приехал поздно.",source:"Опрос",published:new Date(end).toISOString(),rating:1,analysis:classify("Курьер приехал поздно.",1),author:null,status:"Готово"};
 const old={...row,id:"old",published:"2025-01-01T00:00:00.000Z",source:"Архив"};
 const m=metrics([row,old],"MarketPro",[],end,7,[35,30,20,15]);
 const cards=[row,old].map(r=>({...template("Доставка",[r.id]),id:r.id,title:r.id}));
 const r=makeReport(m,cards,7,end,true);
 assert.equal(r.sections.length,9);assert.equal(r.sections[6].lines.length,1);assert.match(r.sections[6].lines[0],/current/);
 assert.deepEqual(r.sections[8].lines,["Опрос · 1 отзывов"]);assert.ok(!reportCsv(r).includes("Архив"));assert.match(reportCsv(r),/Синтетический/);
});
test("Пустая выборка даёт пригодный для экспорта отчёт",()=>{
 const r=makeReport(metrics([],"Продукт",[],0,7,[35,30,20,15]),[],7,0,false);
 assert.match(reportCsv(r),/Нет данных/);assert.match(r.sections[0].lines[0],/отзывов о продукте нет/);
});
