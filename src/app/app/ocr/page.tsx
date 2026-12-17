import { LoadMoreLink } from "@/components/load-more-link";
import { EmptyState } from "@/components/empty-state";
import { PageNotice } from "@/components/page-notice";
import { ActionStateForm } from "@/components/action-state-form";
import { redirect } from "next/navigation";
import { SubmitButton } from "@/components/submit-button";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { ReceiptOcr } from "./receipt-ocr";
import { acceptOcrDraft } from "./actions";
function todayDhaka(){const p=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Dhaka",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const v=(k:string)=>p.find(x=>x.type===k)?.value??"";return v("year")+"-"+v("month")+"-"+v("day");}
export default async function OcrPage({searchParams}:{searchParams:Promise<{saved?:string;error?:string;before?:string}>}){
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");const supabase=await createClient();const params=await searchParams;
 let draftQuery=supabase.from("ocr_receipt_drafts").select("id,uploaded_by,storage_path,extracted_fields,status,created_at").eq("mess_id",mess.id).order("created_at",{ascending:false});if(params.before)draftQuery=draftQuery.lt("created_at",params.before);
 const [{data:draftRows,error},{data:accounts},{data:{user}}]=await Promise.all([
  draftQuery.limit(31),
  supabase.from("mess_accounts").select("id,name").eq("mess_id",mess.id),
  supabase.auth.getUser()
 ]);
 if(error)throw new Error("Unable to load receipt drafts");const drafts=(draftRows??[]).slice(0,30);const hasMoreDrafts=(draftRows??[]).length>30;const isManager=["owner","first_manager","second_manager"].includes(mess.role);
 const visible=(drafts??[]).filter(d=>d.uploaded_by===user?.id||isManager);
 const enriched=await Promise.all(visible.map(async d=>{const {data}=await supabase.storage.from("messhub-documents").createSignedUrl(d.storage_path,300);return {...d,receiptUrl:data?.signedUrl??null};}));
 return <div className="page-stack"><div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()} · EXPENSE EVIDENCE</span><h1>Receipt OCR</h1><p className="muted">OCR suggestions are untrusted drafts. Review and confirm them before they become a pending expense.</p></div><span className="module-icon large" aria-hidden="true">▧</span></div>
 {params.saved&&<PageNotice kind="success">Receipt saved as a review draft.</PageNotice>}{params.error&&<PageNotice kind="error">Could not process this receipt. Check the image, extracted text and account.</PageNotice>}
 <ReceiptOcr today={todayDhaka()}/>
 <section className="content-panel"><div className="panel-heading"><div><h2>Your receipt drafts</h2><p>Accepted drafts create pending expenses; only a different manager can approve them.</p></div></div>
  {enriched.length?enriched.map(d=>{const fields=(d.extracted_fields??{}) as Record<string,string>;return <article className="notification-item" key={d.id}><div className="notification-content"><div className="notification-meta"><b>{fields.merchant||"Receipt draft"}</b><span>{d.status.replaceAll("_"," ")}</span></div><p>{fields.raw_text?.slice(0,280)||"No OCR text stored."}</p>{d.receiptUrl&&<p><Link href={d.receiptUrl} target="_blank" rel="noreferrer">Open private receipt image</Link></p>}
   {d.status==="needs_review"&&<ActionStateForm action={acceptOcrDraft} className="data-form"><input type="hidden" name="draft_id" value={d.id}/><label>Pay from account<select name="account_id" required>{(accounts??[]).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label><label>Amount (৳)<input name="amount" defaultValue={fields.amount_taka||""} required inputMode="decimal"/></label><label>Category<input name="category" defaultValue="bazar" maxLength={80} required/></label><label>Description<input name="description" defaultValue={fields.merchant||"Receipt expense"} maxLength={300} required/></label><label>Date<input name="incurred_on" type="date" defaultValue={fields.incurred_on||todayDhaka()} required/></label><label>Split policy<select name="split_policy"><option value="meal_weighted">Meal weighted</option><option value="equal">Equal</option></select></label><SubmitButton className="primary-button" type="submit">Confirm and submit expense</SubmitButton></ActionStateForm>}
  </div></article>}):<EmptyState title="Nothing here yet" description="No receipt drafts yet." />}
  {hasMoreDrafts&&drafts.length>0&&<LoadMoreLink href={"/app/ocr?before="+encodeURIComponent(drafts[drafts.length-1].created_at)} label="Load older receipt drafts"/>}
 </section></div>;
}
