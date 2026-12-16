"use client";
import { useEffect,useState } from "react";
import { usePathname,useRouter } from "next/navigation";

export function LocaleSwitcher({ initialLocale,initialTheme="light" }: { initialLocale:"bn"|"en";initialTheme?:"light"|"dark" }) {
  const pathname=usePathname();
  const router=useRouter();
  const [locale,setLocale]=useState<"bn"|"en">(initialLocale);
  const [theme,setTheme]=useState<"light"|"dark">(initialTheme);
  useEffect(()=>{const saved=localStorage.getItem("messhub-theme");const current=document.documentElement.dataset.theme;setTheme(saved==="dark"||saved==="light"?saved:current==="dark"?"dark":initialTheme);},[initialTheme]);
  if(pathname.startsWith("/app"))return null;

  function toggleLocale(){
    const next=locale==="en"?"bn":"en";
    setLocale(next);
    localStorage.setItem("messhub-locale",next);
    document.cookie="messhub-locale="+next+"; Path=/; Max-Age=31536000; SameSite=Lax";
    document.documentElement.lang=next;
    if(pathname==="/"&&next==="bn")router.push("/bn",{scroll:false});
    else if(pathname==="/bn"&&next==="en")router.push("/",{scroll:false});
    router.refresh();
  }
  function toggleTheme(){
    const next=theme==="light"?"dark":"light";
    setTheme(next);
    document.documentElement.dataset.theme=next;
    localStorage.setItem("messhub-theme",next);
    document.cookie="messhub-theme="+next+"; Path=/; Max-Age=31536000; SameSite=Lax";
  }

  return <div className="public-preferences" aria-label="Display preferences">
    <button type="button" className="locale-floating" onClick={toggleLocale} aria-label={locale==="en"?"বাংলা":"English"}>{locale==="en"?"বাংলা":"English"}</button>
    <button type="button" className="theme-floating" onClick={toggleTheme} aria-label={theme==="light"?"Dark":"Light"} aria-pressed={theme==="dark"}>{theme==="dark"?"Light":"Dark"}</button>
  </div>;
}
