"use client";
import { useId,useState } from "react";
import type { ChangeEvent } from "react";

type Props={name:string;accept:string;allowedTypes:string[];maxBytes:number;required?:boolean;label:string};
export function FileValidationInput({name,accept,allowedTypes,maxBytes,required=false,label}:Props){
 const id=useId();
 const [error,setError]=useState("");
 function validate(event:ChangeEvent<HTMLInputElement>){
  const file=event.currentTarget.files?.[0];
  if(!file){setError("");return;}
  if(file.size<1){setError("The selected file is empty.");event.currentTarget.value="";return;}
  if(file.size>maxBytes){setError("File is too large. Maximum size: "+Math.round(maxBytes/1024/1024)+" MB.");event.currentTarget.value="";return;}
  if(!allowedTypes.includes(file.type)){setError("This file type is not supported.");event.currentTarget.value="";return;}
  setError("");
 }
 return <span className="file-validation-input">
  <input id={id} name={name} type="file" accept={accept} required={required} onChange={validate} aria-invalid={Boolean(error)} aria-describedby={error?id+"-error":undefined}/>
  {error&&<span id={id+"-error"} className="field-error" role="alert">{error}</span>}
  <span className="sr-only">{label}</span>
 </span>;
}
