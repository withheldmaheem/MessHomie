import { ActionStateForm } from "@/components/action-state-form";
import type { Metadata } from "next";
import { SubmitButton } from "@/components/submit-button";
import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { signUp } from "../actions";

export const metadata: Metadata = {
  title: "Create an account",
  description: "Join a MessHomie workspace using a valid invitation from your Owner or Manager.",
  robots: { index: false, follow: false },
};

export default async function SignUpPage({searchParams}:{searchParams:Promise<{token?:string;error?:string}>}) {
  const params=await searchParams;
  return <main className="auth-page"><section className="auth-card"><Link href="/" className="brand"><span className="brand-mark"><BrandMark size={28} /></span><span><b>MessHomie</b><small>Smart shared living</small></span></Link><span className="eyebrow">INVITATION REQUIRED</span><h1>Create your account</h1><p className="muted">MessHomie registration is invitation-only. Ask your mess Owner or Manager for a valid invitation link.</p>{params.error&&<p className="notice-error" role="alert">Registration failed. Check your invitation, username, email and password.</p>}<ActionStateForm action={signUp} className="auth-form"><label>Invitation token<input name="token" required autoComplete="one-time-code" defaultValue={params.token??""} placeholder="Paste your invitation token"/></label><label>Your name<input name="name" required minLength={2} maxLength={80} placeholder="Full name"/></label><label>Username<input name="username" required minLength={3} maxLength={24} pattern="[a-zA-Z0-9_]{3,24}" autoComplete="username" placeholder="letters, numbers and underscore"/></label><label>Email address<input name="email" type="email" required autoComplete="email" placeholder="you@example.com"/></label><label>Password<input name="password" type="password" required minLength={10} autoComplete="new-password" placeholder="At least 10 characters"/></label><SubmitButton className="primary-button" type="submit">Create account <span>→</span></SubmitButton></ActionStateForm><p className="auth-foot">Already registered? <Link href="/auth/sign-in">Sign in</Link></p></section></main>;
}
