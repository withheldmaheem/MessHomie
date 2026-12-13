"use client";
import { useEffect,useState } from "react";
import { usePathname } from "next/navigation";
export function LocaleSwitcher(){
 const pathname=usePathname();
 const [locale,setLocale]=useState<"bn"|"en">("en");
 useEffect(()=>{
  const saved=localStorage.getItem("messhub-locale");
  const cookie=document.cookie.split(";").map(x=>x.trim()).find(x=>x.startsWith("messhub-locale="))?.split("=")[1];
  const next=saved==="bn"||cookie==="bn"?"bn":"en";
  setLocale(next);
 },[]);
 if(pathname.startsWith("/app"))return null;
 function toggle(){
  const next=locale==="en"?"bn":"en";
  setLocale(next);localStorage.setItem("messhub-locale",next);
  document.cookie="messhub-locale="+next+"; Path=/; Max-Age=31536000; SameSite=Lax";
  window.location.reload();
 }
 return <button type="button" className="locale-floating" onClick={toggle} aria-label={locale==="en"?"Switch language to Bengali":"Switch language to English"}>{locale==="en"?"বাংলা":"English"}</button>;
}
