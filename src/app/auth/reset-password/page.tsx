import { ActionStateForm } from "@/components/action-state-form";
import { SubmitButton } from "@/components/submit-button";
import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { updatePassword } from "../actions";
export default async function ResetPasswordPage({searchParams}:{searchParams:Promise<{error?:string}>}){
 const params=await searchParams;
 return <main className="auth-page"><section className="auth-card"><Link href="/" className="brand"><span className="brand-mark"><BrandMark size={28} /></span><span><b>MessHomie</b><small>Smart shared living</small></span></Link><span className="eyebrow">SECURE YOUR ACCOUNT</span><h1>Choose a new password</h1><p className="muted">Open this page from your recovery email, then set a new password.</p>{params.error&&<p className="notice-error" role="alert">The recovery session may have expired or the password is invalid. Request a new link.</p>}<ActionStateForm action={updatePassword} className="auth-form"><label>New password<input name="password" type="password" required minLength={10} autoComplete="new-password"/></label><label>Confirm password<input name="confirm" type="password" required minLength={10} autoComplete="new-password"/></label><SubmitButton className="primary-button" type="submit">Update password</SubmitButton></ActionStateForm><p className="auth-foot"><Link href="/auth/forgot-password">Request another recovery link</Link></p></section></main>;
}