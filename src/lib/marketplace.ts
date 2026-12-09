export function reviewPage(value: string) {
  const input = value.trim();
  const url = new URL(input.includes("://") ? input : "https://" + input);
  if (url.protocol !== "https:" || url.username || url.password || url.port) {
    throw Error("Нужна HTTPS-ссылка на карточку товара.");
  }
  const host = url.hostname.replace(/^www\./, "");
  if (host === "wildberries.ru") {
    const match = url.pathname.match(/^\/catalog\/(\d+)(?:\/(?:detail\.aspx|feedbacks))?\/?$/i);
    if (match) return new URL("/catalog/" + match[1] + "/feedbacks", "https://www.wildberries.ru").href;
  }
  if (host === "ozon.ru") {
    const match = url.pathname.match(/^\/product\/((?:(?:[\w-]|%[\da-f]{2})+-)?\d+)(?:\/reviews)?\/?$/i);
    if (match) return new URL("/product/" + match[1] + "/reviews/", "https://www.ozon.ru").href;
  }
  throw Error("Вставьте полную ссылку на карточку товара Ozon или Wildberries из адресной строки.");
}

export function marketplaceItem(link: string) {
  const url = new URL(reviewPage(link));
  const ozon = url.hostname === "www.ozon.ru";
  const sku = url.pathname.match(ozon ? /(\d+)\/reviews\/$/ : /catalog\/(\d+)\//)?.[1];
  if (!sku) throw Error("Не удалось определить артикул.");
  return {sku, market: ozon ? "ozon" : "wb", source: ozon ? "Ozon" : "Wildberries"};
}
