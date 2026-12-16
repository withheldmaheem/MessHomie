export default function Loading() {
  return (
    <main className="auth-page" aria-busy="true" aria-live="polite">
      <section className="auth-card">
        <span className="eyebrow">MESSHOMIE</span>
        <h1>Loading your page…</h1>
        <p className="muted">Please wait while the next page is prepared.</p>
      </section>
    </main>
  );
}
