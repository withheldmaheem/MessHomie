"use client";
import { useState } from "react";
import { createWorker } from "tesseract.js";
import { uploadReceiptDraft } from "./actions";
import { isoDateSchema } from "@/lib/validation";
export function ReceiptOcr({today}:{today:string}){
 const [text,setText]=useState("");const [merchant,setMerchant]=useState("");const [amount,setAmount]=useState("");const [date,setDate]=useState(today);const [busy,setBusy]=useState(false);const [error,setError]=useState("");
 async function readReceipt(file:File|undefined){
  if(!file)return;
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>10*1024*1024){setError("Use a JPG, PNG or WebP image under 10 MB.");return;}
  setBusy(true);setError("");setText("");
  let worker:Awaited<ReturnType<typeof createWorker>>|null=null;
  try{
   worker=await createWorker("eng+ben");
   const result=await worker.recognize(file);const extracted=result.data.text.trim();setText(extracted);
   const amountMatch=extracted.match(/(?:grand\s+total|net\s+payable|total|amount|মোট|সর্বমোট)[^0-9]{0,24}([0-9,]+(?:\.[0-9]{1,2})?)/i);
   if(amountMatch)setAmount(amountMatch[1].replace(/,/g,""));
   const dateMatch=extracted.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
   if(dateMatch)setDate(dateMatch[1]+"-"+dateMatch[2].padStart(2,"0")+"-"+dateMatch[3].padStart(2,"0"));
   const firstLine=extracted.split("\n").map(x=>x.trim()).find(x=>x.length>1);if(firstLine)setMerchant(firstLine.slice(0,120));
  }catch{setError("OCR could not read this image. You can still type the extracted details manually.");}
  finally{if(worker)await worker.terminate();setBusy(false);}
 }
 return <section className="content-panel"><div className="panel-heading"><div><h2>Scan a receipt</h2><p>OCR runs in your browser with English and Bengali language data. Verify every extracted value before submitting.</p></div></div>
  <form action={uploadReceiptDraft} className="data-form single-form">
   <label>Receipt image<input type="file" name="receipt" accept="image/jpeg,image/png,image/webp" required onChange={event=>void readReceipt(event.target.files?.[0])}/></label>
   {busy&&<p role="status" className="muted">Reading receipt… This may take a moment on mobile.</p>}
   {error&&<p role="alert" className="notice-error">{error}</p>}
   <label>Merchant / shop<input name="merchant" value={merchant} onChange={e=>setMerchant(e.target.value)} maxLength={120} placeholder="Shop name"/></label>
   <label>Detected amount (৳)<input name="amount" value={amount} onChange={e=>setAmount(e.target.value)} inputMode="decimal" placeholder="0.00"/></label>
   <label>Purchase date<input name="incurred_on" type="date" value={date} onChange={e=>setDate(e.target.value)} required/></label>
   <label>OCR text — edit if needed<textarea name="raw_text" value={text} onChange={e=>setText(e.target.value)} rows={7} required maxLength={12000} placeholder="Extracted receipt text appears here. You can also type it manually."/></label>
   <button className="primary-button" type="submit" disabled={busy||text.trim().length===0}>Save as review draft</button>
  </form>
 </section>;
}
