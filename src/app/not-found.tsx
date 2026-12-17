import Link from "next/link";

export default function NotFound(){
 return <main className="auth-page"><section className="auth-card">
  <span className="eyebrow">MESSHOMIE · 404</span><h1>Page not found</h1>
  <p className="muted">This page may have moved or is not available to your account.</p>
  <div className="hero-actions"><Link className="primary-button" href="/">Go home</Link><Link className="secondary-button" href="/app">Workspace</Link></div>
 </section></main>;
}
