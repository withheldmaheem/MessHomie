"use client";
import { useActionState,useCallback,useEffect,useRef,useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { uploadReceiptDraft } from "./actions";
import { extractReceiptFields } from "@/lib/receipt-ocr";
import { FileValidationInput } from "@/components/file-validation-input";
import { INITIAL_FORM_ACTION_STATE } from "@/lib/action-state";
export function ReceiptOcr({today}:{today:string}){
 const [text,setText]=useState("");const [merchant,setMerchant]=useState("");const [amount,setAmount]=useState("");const [date,setDate]=useState(today);const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [progress,setProgress]=useState(0);const [progressLabel,setProgressLabel]=useState("");
 const [actionState,formAction,submitPending]=useActionState(uploadReceiptDraft,INITIAL_FORM_ACTION_STATE);
 const runId=useRef(0);
 const workerRef=useRef<{terminate:()=>Promise<unknown>}|null>(null);
 const terminatedWorkers=useRef(new WeakSet<object>());
 const terminateWorker=useCallback(async(worker:{terminate:()=>Promise<unknown>}|null)=>{
  if(!worker||terminatedWorkers.current.has(worker))return;
  terminatedWorkers.current.add(worker);
  await worker.terminate();
 },[]);
 useEffect(()=>()=>{runId.current+=1;void terminateWorker(workerRef.current);},[terminateWorker]);
 async function readReceipt(file:File|undefined){
  if(!file){runId.current+=1;void workerRef.current?.terminate();workerRef.current=null;setBusy(false);return;}
  const currentRun=++runId.current;
  void terminateWorker(workerRef.current);workerRef.current=null;
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>10*1024*1024){setBusy(false);setProgress(0);setError("Use a JPG, PNG or WebP image under 10 MB.");return;}
  setBusy(true);setError("");setText("");setProgress(0);setProgressLabel("Preparing OCR…");
  let worker:{terminate:()=>Promise<unknown>;recognize:(image:File)=>Promise<{data:{text:string}}> }|null=null;
  try{
   const {createWorker}=await import("tesseract.js");
   worker=await createWorker("eng+ben",undefined,{logger:(message)=>{if(currentRun!==runId.current)return;setProgress(Math.round((message.progress??0)*100));setProgressLabel(message.status||"Reading receipt…");}});
   if(currentRun!==runId.current){await terminateWorker(worker);return;}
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
   if(worker)await terminateWorker(worker);
   if(currentRun===runId.current){workerRef.current=null;setBusy(false);}
  }
 }
 return <section className="content-panel"><div className="panel-heading"><div><h2>Scan a receipt</h2><p>OCR runs in your browser with English and Bengali language data. Verify every extracted value before submitting.</p></div></div>
  <form action={formAction} className="data-form single-form">
   <label>Receipt image<FileValidationInput name="receipt" label="Receipt image" accept="image/jpeg,image/png,image/webp" required maxBytes={10*1024*1024} allowedTypes={["image/jpeg","image/png","image/webp"]} serverError={actionState.fieldErrors.receipt} onFileChange={file=>void readReceipt(file)}/></label>
   {busy&&<div role="status" aria-live="polite" className="muted"><p>{progressLabel} · {progress}%</p><progress max={100} value={progress} aria-label="Receipt scan progress"/></div>}
   {error&&<p role="alert" className="notice-error">{error}</p>}
   <label>Merchant / shop<input name="merchant" value={merchant} onChange={e=>setMerchant(e.target.value)} maxLength={120} placeholder="Shop name" aria-invalid={Boolean(actionState.fieldErrors.merchant)} aria-describedby={actionState.fieldErrors.merchant?"ocr-merchant-error":undefined}/>{actionState.fieldErrors.merchant&&<span id="ocr-merchant-error" className="field-error">{actionState.fieldErrors.merchant}</span>}</label>
   <label>Detected amount (৳)<input name="amount" value={amount} onChange={e=>setAmount(e.target.value)} inputMode="decimal" placeholder="0.00" aria-invalid={Boolean(actionState.fieldErrors.amount)} aria-describedby={actionState.fieldErrors.amount?"ocr-amount-error":undefined}/>{actionState.fieldErrors.amount&&<span id="ocr-amount-error" className="field-error">{actionState.fieldErrors.amount}</span>}</label>
   <label>Purchase date<input name="incurred_on" type="date" value={date} onChange={e=>setDate(e.target.value)} required aria-invalid={Boolean(actionState.fieldErrors.incurred_on)} aria-describedby={actionState.fieldErrors.incurred_on?"ocr-date-error":undefined}/>{actionState.fieldErrors.incurred_on&&<span id="ocr-date-error" className="field-error">{actionState.fieldErrors.incurred_on}</span>}</label>
   <label>OCR text — edit if needed<textarea name="raw_text" value={text} onChange={e=>setText(e.target.value)} rows={7} required maxLength={12000} placeholder="Extracted receipt text appears here. You can also type it manually." aria-invalid={Boolean(actionState.fieldErrors.raw_text)} aria-describedby={actionState.fieldErrors.raw_text?"ocr-text-error":undefined}/>{actionState.fieldErrors.raw_text&&<span id="ocr-text-error" className="field-error">{actionState.fieldErrors.raw_text}</span>}</label>
   {actionState.message&&<p className="notice-error" role="alert">{actionState.message}</p>}<SubmitButton className="primary-button" type="submit" disabled={busy||submitPending||text.trim().length===0}>Save as review draft</SubmitButton>
  </form>
 </section>;
}
