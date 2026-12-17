import { ActionStateForm } from "@/components/action-state-form";
import { SubmitButton } from "@/components/submit-button";
import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { requestPasswordReset } from "../actions";
export default async function ForgotPasswordPage({searchParams}:{searchParams:Promise<{sent?:string;error?:string}>}){
 const params=await searchParams;
 return <main className="auth-page"><section className="auth-card"><Link href="/" className="brand"><span className="brand-mark"><BrandMark size={28} /></span><span><b>MessHomie</b><small>Smart shared living</small></span></Link><span className="eyebrow">ACCOUNT RECOVERY</span><h1>Reset your password</h1><p className="muted">Enter your account email. If it is registered, Supabase will send a secure recovery link.</p>{params.sent&&<p className="notice-success" role="status">If the account exists, a recovery email has been sent.</p>}{params.error&&<p className="notice-error" role="alert">Could not request recovery. Check configuration and try again.</p>}<ActionStateForm action={requestPasswordReset} className="auth-form"><label>Email address<input name="email" type="email" required autoComplete="email" placeholder="you@example.com"/></label><SubmitButton className="primary-button" type="submit">Send recovery link</SubmitButton></ActionStateForm><p className="auth-foot"><Link href="/auth/sign-in">Back to sign in</Link></p></section></main>;
}