"use client";
import { useEffect,useRef,useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { uploadReceiptDraft } from "./actions";
import { extractReceiptFields } from "@/lib/receipt-ocr";
export function ReceiptOcr({today}:{today:string}){
 const [text,setText]=useState("");const [merchant,setMerchant]=useState("");const [amount,setAmount]=useState("");const [date,setDate]=useState(today);const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [progress,setProgress]=useState(0);const [progressLabel,setProgressLabel]=useState("");
 const runId=useRef(0);
 const workerRef=useRef<{terminate:()=>Promise<unknown>}|null>(null);
 useEffect(()=>()=>{runId.current+=1;void workerRef.current?.terminate();},[]);
 async function readReceipt(file:File|undefined){
  if(!file)return;
  const currentRun=++runId.current;
  void workerRef.current?.terminate();workerRef.current=null;
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>10*1024*1024){setBusy(false);setProgress(0);setError("Use a JPG, PNG or WebP image under 10 MB.");return;}
  setBusy(true);setError("");setText("");setProgress(0);setProgressLabel("Preparing OCR…");
  let worker:{terminate:()=>Promise<unknown>;recognize:(image:File)=>Promise<{data:{text:string}}> }|null=null;
  try{
   const {createWorker}=await import("tesseract.js");
   worker=await createWorker("eng+ben",undefined,{logger:(message)=>{if(currentRun!==runId.current)return;setProgress(Math.round((message.progress??0)*100));setProgressLabel(message.status||"Reading receipt…");}});
   if(currentRun!==runId.current){await worker.terminate();return;}
   workerRef.current=worker;
   const result=await worker.recognize(file);
   if(currentRun!==runId.current)return;
   const extracted=result.data.text.trim();setText(extracted);
   const fields=extractReceiptFields(extracted);
   if(fields.amount)setAmount(fields.amount);
   if(fields.date)setDate(fields.date);
   if(fields.merchant)setMerchant(fields.merchant);
   setProgress(100);setProgressLabel("Receipt scan complete");
  }catch{
   if(currentRun===runId.current)setError("OCR could not read this image. You can still type the extracted details manually.");
  }finally{
   if(worker)await worker.terminate();
   if(currentRun===runId.current){workerRef.current=null;setBusy(false);}
  }
 }
 return <section className="content-panel"><div className="panel-heading"><div><h2>Scan a receipt</h2><p>OCR runs in your browser with English and Bengali language data. Verify every extracted value before submitting.</p></div></div>
  <form action={uploadReceiptDraft} className="data-form single-form">
   <label>Receipt image<input type="file" name="receipt" accept="image/jpeg,image/png,image/webp" required onChange={event=>{const file=event.currentTarget.files?.[0];if(file&&(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>10*1024*1024))event.currentTarget.value="";void readReceipt(file);}}/></label>
   {busy&&<div role="status" aria-live="polite" className="muted"><p>{progressLabel} · {progress}%</p><progress max={100} value={progress} aria-label="Receipt scan progress"/></div>}
   {error&&<p role="alert" className="notice-error">{error}</p>}
   <label>Merchant / shop<input name="merchant" value={merchant} onChange={e=>setMerchant(e.target.value)} maxLength={120} placeholder="Shop name"/></label>
   <label>Detected amount (৳)<input name="amount" value={amount} onChange={e=>setAmount(e.target.value)} inputMode="decimal" placeholder="0.00"/></label>
   <label>Purchase date<input name="incurred_on" type="date" value={date} onChange={e=>setDate(e.target.value)} required/></label>
   <label>OCR text — edit if needed<textarea name="raw_text" value={text} onChange={e=>setText(e.target.value)} rows={7} required maxLength={12000} placeholder="Extracted receipt text appears here. You can also type it manually."/></label>
   <SubmitButton className="primary-button" type="submit" disabled={busy||text.trim().length===0}>Save as review draft</SubmitButton>
  </form>
 </section>;
}
