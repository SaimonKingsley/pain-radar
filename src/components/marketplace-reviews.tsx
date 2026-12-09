"use client";
import {useState} from "react";
import {FreeReviewImport} from "./free-review-import";
import {api} from "./account";
import {marketplaceItem, reviewPage} from "../lib/marketplace";
import {identity, type Input} from "../lib/reviews";

type Family={group:number;total:number|null;invalid:number;rows:Input[];variants:{sku:string;color:string;count:number}[]};
export function MarketplaceReviews({products,save,fromLink,onLoaded,compact}:{compact:boolean; onLoaded:(source:string,members?:string[])=>void; fromLink:boolean; products:string[]; save:(rows:Input[])=>Promise<void>}) {
  const [link,setLink] = useState("");
  const [operation,setOperation] = useState<"public"|"import"|"seller"|null>(null);
  const busy = operation !== null;
  const [message,setMessage] = useState("");
  const [manual,setManual] = useState(false);
  const [reviews,setReviews] = useState<Input[]>([]);
  const [reefKey,setReefKey] = useState("");
  const [nextPage,setNextPage] = useState<number>();

  const [family,setFamily]=useState<Family|null>(null);
  const [variant,setVariant]=useState("");
  const [token,setToken]=useState("");
  const selection=family?.rows.filter(r=>!variant || r.source==="Wildberries · "+variant)??[];

  let linkedWbSku: string | undefined;
  let ozonReviewLink: string | undefined;
  try {
    const item = marketplaceItem(link);
    if (item.market === "wb") linkedWbSku = item.sku;
    else ozonReviewLink = reviewPage(link);
  } catch {
    // The main form reports invalid links when submitted.
  }

  async function importFamily(seller = false) {
    if (busy || (seller ? !linkedWbSku : !family)) return;
    const selected = variant || (family ? undefined : linkedWbSku);
    setOperation(seller ? "seller" : "import");
    setMessage("");
    setReviews([]);
    try {
      const result: Pick<Family, "rows" | "invalid"> = seller
        ? await api("/api/marketplace", {link, token, selected, product:fromLink ? undefined : products[0]})
        : {rows:selection, invalid:0};
      if (result.rows.length) {
        await save(result.rows);
        if (selected) onLoaded("Wildberries · " + selected);
        else if (family) onLoaded("Карточка WB · " + family.group, family.variants.map(v => "Wildberries · " + v.sku));
      }
      setReviews(result.rows);
      const label = seller ? "История из кабинета продавца" : "Публичная выборка";
      const skipped = result.invalid ? " Пропущено некорректных записей: " + result.invalid + "." : "";
      setMessage(label + " · обработано записей: " + result.rows.length + "." + skipped);
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setOperation(null);
      if (seller) setToken("");
    }
  }
  async function load(page = 1) {
    if (busy) return;
    setOperation("public");
    setMessage("");
    if (page === 1) {
      setReviews([]);
      setFamily(null);
      setVariant("");
      setNextPage(undefined);
    }
    try {
      const result = await api("/api/marketplace", {
        link, product:fromLink ? undefined : products[0],
        reefKey:ozonReviewLink ? reefKey.trim() || undefined : undefined,
        page:page === 1 ? undefined : page
      });
      const rows:Input[] = result.rows;
      if(result.variants){
        setFamily(result);
        setManual(false);
        return;
      }
      if (rows.length) await save(rows);
      if (rows.length) onLoaded(result.source);
      setReviews(current => [...new Map([...current, ...rows].map(row => [identity(row), row])).values()]);
      setNextPage(result.nextPage);
      setManual(!rows.length && page === 1 && !result.nextPage);
      const more = result.hasNext ? " Показана часть отзывов." : "";
      const undated = result.undated ? " Отзывы без даты: " + result.undated + ". Для них указана дата импорта." : "";
      setMessage(rows.length ? "Получено текстовых отзывов: " + rows.length + "." + more + undated : "На этой странице нет текстовых отзывов.");
    } catch (e) {if (page === 1) setManual(true);setMessage((e as Error).message);}
    finally {setOperation(null);}
  }
  return <section className="card">
    <form onSubmit={event=>{event.preventDefault();void load();}}>
      <label>Ссылка на товар Ozon или Wildberries<input required disabled={busy} value={link} placeholder="https://…" onChange={event=>{setLink(event.target.value);setFamily(null);setVariant("");setToken("");setReviews([]);setNextPage(undefined);setManual(false);setMessage("");}}/></label>
      {ozonReviewLink && <details>
        <summary>Подключить автоматический импорт Ozon</summary>
        <p><a href="https://reefapi.com/signup?from=ozon" target="_blank" rel="noopener noreferrer">Получить ключ ReefAPI ↗</a></p>
        <label>Ключ ReefAPI<input type="password" autoComplete="off" disabled={busy} maxLength={512} value={reefKey} onChange={event=>setReefKey(event.target.value)}/></label>
        <small>Ключ хранится в форме до её закрытия или обновления страницы.</small>
      </details>}
      <div className="row">
        <button className="primary" disabled={busy || !link.trim()}>{operation === "public" ? "Получаем отзывы…" : "Показать отзывы"}</button>
        {ozonReviewLink && <a href={ozonReviewLink} target="_blank" rel="noopener noreferrer">Открыть отзывы на Ozon ↗</a>}
      </div>
    </form>
    {family && <section>
      <label>Вариант товара<select disabled={busy} value={variant} onChange={e=>{setVariant(e.target.value);setReviews([]);setMessage("")}}>
        <option value="">Все варианты карточки</option>
        {family.variants.map(v=><option key={v.sku} value={v.sku}>{v.color?v.color+" · ":""}{v.sku} · {v.count}</option>)}
      </select></label>
      <p>Публичная выдача по карточке: {family.rows.length}{family.total!==null?" из "+family.total:" (общее число неизвестно)"}. В выбранных вариантах: {selection.length}, с текстом: {selection.filter(r=>r.text).length}.</p>
      {family.invalid>0 && <p>Пропущено некорректных записей: {family.invalid}.</p>}
      <button className="primary" disabled={busy||!selection.length} onClick={()=>importFamily()}>{operation === "import" ? "Добавляем отзывы…" : "Добавить выбранные отзывы"}</button>
    </section>}
    {linkedWbSku && <details>
      <summary>История из кабинета продавца WB</summary>
      <p>{!family || variant ? "Артикул " + (variant || linkedWbSku) : "Все варианты карточки"}</p>
      <label>Токен продавца WB с доступом к отзывам<input type="password" autoComplete="off" disabled={busy} value={token} onChange={e=>setToken(e.target.value)}/></label>
      <button disabled={busy||!token.trim()} onClick={()=>importFamily(true)}>{operation === "seller" ? "Загружаем историю…" : "Загрузить историю с архивом"}</button>
    </details>}
    {message && <p role="status">{message}</p>}
    {link.trim() && !busy && <details open={manual} onToggle={event=>setManual(event.currentTarget.open)}>
      <summary>Перенести отзывы вручную</summary>
      <FreeReviewImport link={link} product={products[0]} fromLink={fromLink} save={async rows=>{
        await save(rows);
        setReviews(rows);
        onLoaded(rows[0].source);
      }}/>
    </details>}
    {reviews.length>0 && <details open={!compact}><summary>{family && !variant?"Все варианты":reviews[0].source} · {reviews.length}</summary>
      <div style={{maxHeight:"45vh",overflowY:"auto"}}>{reviews.map(row=><p key={row.source + "/" + row.externalId}><strong>{row.rating ? row.rating + "/5 · " : ""}{row.published.slice(0,10)}</strong><br/>{row.text||"Оценка без текста"}</p>)}</div>
    </details>}
    {nextPage && <button type="button" disabled={busy} onClick={()=>void load(nextPage)}>{busy ? "Получаем отзывы…" : "Загрузить ещё отзывы"}</button>}
  </section>;
}
