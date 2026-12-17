import { ActionStateForm } from "@/components/action-state-form";
import type { Metadata } from "next";
import { SubmitButton } from "@/components/submit-button";
import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { signIn } from "../actions";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in securely to your MessHomie shared-living workspace.",
  robots: { index: false, follow: false },
};

export default async function SignInPage({searchParams}:{searchParams:Promise<{error?:string;registered?:string}>}) {
 const params=await searchParams;
 return <main className="auth-page"><section className="auth-card"><Link href="/" className="brand"><span className="brand-mark"><BrandMark size={28} /></span><span><b>MessHomie</b><small>Smart shared living</small></span></Link><span className="eyebrow">WELCOME BACK</span><h1>Sign in to your mess</h1><p className="muted">Use your username or registered email address.</p>{params.registered&&<p className="notice-success" role="status">Account created. You can now sign in.</p>}{params.error&&<p className="notice-error" role="alert">Could not sign in. Check your username/email and password.</p>}<ActionStateForm action={signIn} className="auth-form"><label>Username or email<input name="identifier" type="text" autoComplete="username" required placeholder="username or you@example.com"/></label><label>Password<input name="password" type="password" autoComplete="current-password" required minLength={8} placeholder="Your password"/></label><SubmitButton className="primary-button" type="submit">Continue <span>→</span></SubmitButton></ActionStateForm><p className="auth-foot"><Link href="/auth/forgot-password">Forgot password?</Link></p><p className="auth-foot">New to MessHomie? <Link href="/auth/sign-up">Create account with invitation</Link></p></section></main>;
}
