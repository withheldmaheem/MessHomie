import Link from "next/link";
import { signIn } from "../actions";
export default function SignInPage() {
  return <main className="auth-page"><section className="auth-card"><Link href="/" className="brand"><span className="brand-mark">M</span><span><b>MessHub</b><small>Smart shared living</small></span></Link><span className="eyebrow">WELCOME BACK</span><h1>Sign in to your mess</h1><p className="muted">Use the email address connected to your invitation.</p><form action={signIn} className="auth-form"><label>Email address<input name="email" type="email" autoComplete="email" required placeholder="you@example.com"/></label><label>Password<input name="password" type="password" autoComplete="current-password" required minLength={8} placeholder="Your password"/></label><button className="primary-button" type="submit">Continue <span>→</span></button></form><p className="auth-foot">New to MessHub? <Link href="/auth/sign-up">Create account with invitation</Link></p></section></main>;
}
