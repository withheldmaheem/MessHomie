import { LoadMoreLink } from "@/components/load-more-link";
import { PageNotice } from "@/components/page-notice";
import { EmptyState } from "@/components/empty-state";
import { ActionStateForm } from "@/components/action-state-form";
import { redirect } from "next/navigation";
import { SubmitButton } from "@/components/submit-button";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { uploadDocument } from "./actions";
import { FileValidationInput } from "@/components/file-validation-input";

export default async function DocumentsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string; before?: string }> }) {
  const mess = await getCurrentMess();
  if (!mess) redirect("/app/setup");
  const supabase = await createClient();
  const params = await searchParams;
  let documentQuery = supabase.from("documents").select("id,title,storage_path,mime_type,byte_size,visibility,created_at")
    .eq("mess_id", mess.id).order("created_at", { ascending: false });
  if (params.before) documentQuery = documentQuery.lt("created_at", params.before);
  const { data: documentRows, error } = await documentQuery.limit(101);
  const hasMoreDocuments = (documentRows ?? []).length > 100;
  const documents = (documentRows ?? []).slice(0, 100);
  if (error) throw new Error("Unable to load document vault");
  const canUpload = ["owner", "first_manager", "second_manager"].includes(mess.role);
  const files = await Promise.all((documents ?? []).map(async (document) => {
    const { data } = await supabase.storage.from("messhub-documents").createSignedUrl(document.storage_path, 60);
    return { ...document, url: data?.signedUrl ?? null };
  }));
  return <div className="page-stack">
    <div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()} · PRIVATE STORAGE</span><h1>Document vault</h1><p className="muted">Store agreements, utility bills and important shared-home documents.</p></div><span className="module-icon large" aria-hidden="true">▧</span></div>
    {params.saved && <PageNotice kind="success">Document uploaded.</PageNotice>}
    {params.error && <PageNotice kind="error">Upload failed. Check file type, 20 MB size limit and your manager permissions.</PageNotice>}
    {canUpload && <section className="content-panel"><div className="panel-heading"><div><h2>Upload a document</h2><p>Private storage · PDF, JPG, PNG, WEBP, TXT, DOCX or XLSX · 20 MB maximum.</p></div></div>
      <ActionStateForm id="create-form" action={uploadDocument} className="data-form">
        <label>Document title<input name="title" required minLength={2} maxLength={160} placeholder="House rental agreement"/></label>
        <label>Who can view?<select name="visibility"><option value="managers">Managers and Owner</option><option value="all_members">All active members</option></select></label>
        <label className="form-wide">Choose file<FileValidationInput name="file" required label="Document file" accept=".pdf,.jpg,.jpeg,.png,.webp,.txt,.docx,.xlsx" maxBytes={20*1024*1024} allowedTypes={["application/pdf","image/jpeg","image/png","image/webp","text/plain","application/vnd.openxmlformats-officedocument.wordprocessingml.document","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"]}/></label>
        <SubmitButton className="primary-button" type="submit">Upload securely</SubmitButton>
      </ActionStateForm>
    </section>}
    <section className="content-panel"><div className="panel-heading"><div><h2>Stored documents</h2><p>{files.length} files · signed download links expire after 60 seconds</p></div></div>
      {files.length ? files.map((document) => <article className="document-row" key={document.id}>
        <span className="module-icon" aria-hidden="true">▧</span><div className="document-meta"><b>{document.title}</b><small>{document.mime_type.split("/").pop()?.toUpperCase()} · {(document.byte_size / 1024).toFixed(0)} KB · {document.visibility === "managers" ? "Managers only" : "All members"}</small><small>{new Date(document.created_at).toLocaleDateString("en-BD", { timeZone: "Asia/Dhaka", dateStyle: "medium" })}</small></div>
        {document.url ? <a className="secondary-button" href={document.url} target="_blank" rel="noreferrer">Download</a> : <span className="muted">Unavailable</span>}
      </article>) : <EmptyState title="Nothing here yet" description="No documents have been uploaded." actionHref="#create-form" actionLabel="Upload a document" />}
      {hasMoreDocuments&&documents.length>0&&<LoadMoreLink href={"/app/documents?before="+encodeURIComponent(documents[documents.length-1].created_at)} label="Load older documents"/>}
    </section>
  </div>;
}
