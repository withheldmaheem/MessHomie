"use client";
import { useState } from "react";
import { useFormStatus } from "react-dom";

type ConfirmSubmitProps={
 label:string;
 confirmLabel?:string;
 cancelLabel?:string;
 prompt?:string;
 className?:string;
 disabled?:boolean;
 name?:string;
 value?:string;
};
export function ConfirmSubmit({label,confirmLabel="Confirm",cancelLabel="Cancel",prompt="Are you sure you want to continue?",className="secondary-button",disabled=false,name,value}:ConfirmSubmitProps){
 const [confirming,setConfirming]=useState(false);
 const {pending}=useFormStatus();
 if(!confirming)return <button type="button" className={className} disabled={disabled||pending} onClick={()=>setConfirming(true)}>{label}</button>;
 return <span className="confirm-submit" role="group" aria-label={prompt}>
  <span className="confirm-submit-prompt">{prompt}</span>
  <button type="button" className="text-action" disabled={pending} onClick={()=>setConfirming(false)}>{cancelLabel}</button>
  <button type="submit" name={name} value={value} className={className} disabled={disabled||pending}>{pending?"Working…":confirmLabel}</button>
 </span>;
}
