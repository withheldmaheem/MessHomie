import { ActionStateForm } from "@/components/action-state-form";
import Link from "next/link";
import { createMess } from "../actions";
import { SubmitButton } from "@/components/submit-button";
export default function SetupPage() {
  return <main className="auth-page"><section className="auth-card"><Link href="/app" className="brand"><span className="brand-mark">M</span><span><b>MessHomie</b><small>Smart shared living</small></span></Link><span className="eyebrow">GET STARTED</span><h1>Create your mess</h1><p className="muted">Set up a workspace for your shared home. You will become its Owner and can invite other members later.</p><ActionStateForm action={createMess} className="auth-form"><label>Mess name<input name="name" required minLength={2} maxLength={80} placeholder="e.g. Green View Mess"/></label><SubmitButton className="primary-button" type="submit">Create workspace <span>→</span></SubmitButton></ActionStateForm></section></main>;
}
