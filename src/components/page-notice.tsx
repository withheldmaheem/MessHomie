"use client";

import { useEffect,useState } from "react";
import type { ReactNode } from "react";

const NOTICE_QUERY_KEYS=["saved","updated","error","reviewed","created","responded","acknowledged","read","edited","deleted","reacted","offboarded","revoked","weightsSaved","patternApplied","sent"];

export function PageNotice({kind,children,autoDismiss=kind==="success"}:{kind:"success"|"error";children:ReactNode;autoDismiss?:boolean}){
 const [visible,setVisible]=useState(true);
 useEffect(()=>{
  const url=new URL(window.location.href);
  let changed=false;
  NOTICE_QUERY_KEYS.forEach((key)=>{if(url.searchParams.has(key)){url.searchParams.delete(key);changed=true;}});
  if(changed)window.history.replaceState(window.history.state,"",url.pathname+url.search+url.hash);
 },[]);
 useEffect(()=>{
  if(!autoDismiss)return;
  const timer=window.setTimeout(()=>setVisible(false),5000);
  return()=>window.clearTimeout(timer);
 },[autoDismiss]);
 if(!visible)return null;
 return <div className={`page-notice page-notice-${kind}`} role={kind==="error"?"alert":"status"}>
  <span>{children}</span>
  <button type="button" aria-label="Dismiss notification" onClick={()=>setVisible(false)}>×</button>
 </div>;
}
