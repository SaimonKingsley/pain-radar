import test from "node:test";
import assert from "node:assert/strict";
import {marketplaceItem, reviewPage} from "./marketplace";

test("Открывает отзывы по карточке и убирает параметры рекламы", () => {
  assert.equal(reviewPage("wildberries.ru/catalog/123/detail.aspx?targetUrl=EX"), "https://www.wildberries.ru/catalog/123/feedbacks");
  assert.equal(reviewPage("https://ozon.ru/product/tovar-123/?at=abc"), "https://www.ozon.ru/product/tovar-123/reviews/");
});

test("Принимает только карточки поддерживаемых площадок", () => {
  for (const link of ["https://ozon.ru.example/product/123/", "https://ozon.ru/category/123/", "https://wildberries.ru/catalog/"]) {
    assert.throws(() => reviewPage(link));
  }
});

import {reviewBatch} from "./marketplace-import";
test("Импорт связывает отзыв с артикулом и пропускает повторы и пустые оценки", () => {
  for (const url of ["https://ozon.ru/product/a-123/", "https://wildberries.ru/catalog/123/detail.aspx"]) {
    const item = marketplaceItem(url);
    assert.equal(item.sku, "123");
    const review = {id: 5, text: "Удобно", rating: 4};
    const result = reviewBatch({success: true, reviews: [{text: "👍"}, {text: "x".repeat(12001)}, null, review, review, {text: ""}], has_next: true}, item, "Товар", new Date(0));
    assert.equal(result.rows.length, 1);
    assert.equal(result.rows[0].published, new Date(0).toISOString());
    assert.equal(result.rows[0].text, "Удобно");
    assert.equal(result.undated, 1);
    assert.equal(result.hasNext, true);
  }
});
