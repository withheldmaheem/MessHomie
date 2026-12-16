import Link from "next/link";

export default function NotFound() {
  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="not-found-title">
        <Link href="/" className="brand">
          <span className="brand-mark">M</span>
          <span><b>MessHomie</b><small>Smart shared living</small></span>
        </Link>
        <span className="eyebrow">404 · PAGE NOT FOUND</span>
        <h1 id="not-found-title">This page isn’t here.</h1>
        <p className="muted">The link may be outdated, or the page may have moved. Head back to MessHomie and continue from there.</p>
        <Link href="/" className="primary-button">Back to home <span>→</span></Link>
        <p className="auth-foot">Already have an invitation or account? <Link href="/auth/sign-in">Sign in</Link></p>
      </section>
    </main>
  );
}
