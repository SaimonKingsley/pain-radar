import test from "node:test";import assert from "node:assert/strict";import {classify,csv} from "./reviews";
test("Один смешанный отзыв указывает на два кластера",()=>{const r=classify("Приложение удобное, но доставка постоянно опаздывает, а поддержка отвечает только через сутки",3);assert.equal(r.sentiment,"Смешанная");assert.equal(r.problems.length,2);assert.equal(classify("Заказ не привезли вовремя",1).problems[0].title,r.problems[0].title)});
test("CSV экранирует формулы и кавычки",()=>assert.match(csv([['=x"']]),/'=x""/));
