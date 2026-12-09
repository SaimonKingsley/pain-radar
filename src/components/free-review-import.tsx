"use client";
import {useEffect, useRef, useState} from "react";
import {marketplaceItem} from "../lib/marketplace";
import {incoming, type Input} from "../lib/reviews";

// This function runs as a standalone bookmark on the marketplace page.
function copyVisibleReviews() {
  const host = location.hostname.replace(/^www\./, "");
  const isOzon = host === "ozon.ru" && location.pathname.startsWith("/product/");
  const isWb = host === "wildberries.ru" && location.pathname.startsWith("/catalog/");
  if (!isOzon && !isWb) {
    alert("Откройте карточку товара Ozon или Wildberries, затем нажмите закладку.");
    return;
  }
  const textSelector = "[itemprop=reviewBody], [data-review-text], [data-testid='review-text'], .feedback__text";
  const visibleText = (element: HTMLElement) => element.getClientRects().length > 0 ? element.innerText.trim() : "";
  const readText = (elements: NodeListOf<HTMLElement>) => Array.from(elements)
    .filter(element => !element.parentElement?.closest(textSelector))
    .map(visibleText).filter(text => text.length >= 2);
  const cards = Array.from(document.querySelectorAll<HTMLElement>("[data-review-uuid]"));
  const reviews = isOzon && cards.length ? cards.map(card => {
    const marked = readText(card.querySelectorAll<HTMLElement>(textSelector));
    if (marked.length) return [...new Set(marked)].join("\n");

    // Ozon also renders review paragraphs in elements with preformatted whitespace.
    const preformatted = Array.from(card.querySelectorAll<HTMLElement>("div[style], p[style], span[style]"))
      .filter(el => el.style.whiteSpace.startsWith("pre-"));
    return [...new Set(preformatted.filter(el => !preformatted.some(parent => parent !== el && parent.contains(el)))
      .map(visibleText).filter(text => text.length >= 2))].join("\n");
  }) : readText(document.querySelectorAll<HTMLElement>(textSelector));
  const texts = [...new Set(reviews.filter(Boolean))].slice(0, 500);
  if (!texts.length) {
    alert("Тексты не найдены. Скопируйте нужные отзывы со страницы и вставьте в PainRadar, разделяя отзывы пустой строкой.");
    return;
  }
  const payload = JSON.stringify({format:"painradar-visible-v1", url:location.href, texts});
  const copyManually = () => prompt("Скопируйте данные и вставьте в PainRadar", payload);
  if (!navigator.clipboard?.writeText) {
    copyManually();
    return;
  }
  navigator.clipboard.writeText(payload).then(() => alert("Скопировано отзывов: " + texts.length + ". Вставьте их в PainRadar."))
    .catch(copyManually);
}

type Props = {link: string; product: string; fromLink: boolean; save: (rows: Input[]) => Promise<void>};
export function FreeReviewImport({link, product, fromLink, save}: Props) {
  const bookmark = useRef<HTMLAnchorElement>(null);
  const [raw, setRaw] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    bookmark.current?.setAttribute("href", "javascript:(" + copyVisibleReviews.toString() + ")()");
  }, []);

  async function importTexts() {
    setBusy(true);
    try {
      const item = marketplaceItem(link);
      let texts: string[] = raw.trim().split(/\r?\n\s*\r?\n/);
      if (raw.trim().startsWith('{"format":"painradar-visible-v1"')) {
        const payload = JSON.parse(raw.trim());
        const copied = marketplaceItem(payload.url);
        if (copied.market !== item.market || copied.sku !== item.sku) throw Error("Скопированные отзывы относятся к другой ссылке.");
        if (!Array.isArray(payload.texts) || !payload.texts.every((t: unknown) => typeof t === "string")) throw Error("Некорректный список отзывов.");
        texts = payload.texts;
      }
      const unique = [...new Set(texts.map(text => text.trim()).filter(Boolean))];
      if (!unique.length || unique.length > 500) throw Error("За один раз можно перенести от 1 до 500 отзывов.");
      const source = item.source + " · " + item.sku;
      const published = new Date().toISOString();
      const rows = await Promise.all(unique.map(async text => {
        if (text.length < 2 || text.length > 12000) throw Error("Каждый текст должен содержать от 2 до 12 000 знаков.");
        const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
        const externalId = "text-" + Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("");
        return incoming.parse({text, product: fromLink ? source : product, source, published, author:null, rating:null, externalId});
      }));
      await save(rows);
      setRaw("");
      setMessage("Обработано текстов: " + rows.length + ". Повторы пропущены.");
    } catch (reason) { setMessage((reason as Error).message); }
    finally { setBusy(false); }
  }
  return <section>
    <p>Скопируйте тексты из карточки. Чтобы собрать сразу все загруженные на странице отзывы, перетащите «Собрать отзывы» на панель закладок, откройте отзывы на площадке и нажмите эту закладку.</p>
    <a ref={bookmark} draggable onClick={event => event.preventDefault()}>Собрать отзывы</a>
    <label>Тексты с площадки<textarea value={raw} onChange={event => setRaw(event.target.value)} placeholder="Вставьте результат из закладки или разделите отзывы пустой строкой"/></label>
    <small>В таблице будет указана дата переноса. Оценки и авторы останутся пустыми.</small>
    <button className="primary" type="button" disabled={busy || !raw.trim() || !link.trim()} onClick={importTexts}>Добавить в отзывы</button>
    {message && <p role="status">{message}</p>}
  </section>;
}
