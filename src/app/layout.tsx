import type {ReactNode} from "react";
import "./style.css";
export const metadata={title:"PainRadar — анализ обратной связи",description:"Рабочее пространство продуктовой аналитики"};
export default function Layout({children}:{children:ReactNode}){return <html lang="ru"><body>{children}</body></html>}
