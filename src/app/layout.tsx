import type {ReactNode} from "react";
import "./style.css";
export const metadata={title:"PainRadar — анализ обратной связи",description:"Рабочее пространство продуктовой аналитики"};
export default function Layout({children}:{children:ReactNode}){return <html lang="ru" data-theme="dark" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{__html:`try { if (localStorage.getItem('painradar-theme') === 'light') document.documentElement.dataset.theme = 'light' } catch {}`}}/></head><body>{children}</body></html>}
