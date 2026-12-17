"use client";

import { useEffect,useState } from "react";
import type { ReactNode } from "react";

export function PageNotice({kind,children,autoDismiss=kind==="success"}:{kind:"success"|"error";children:ReactNode;autoDismiss?:boolean}){
 const [visible,setVisible]=useState(true);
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
