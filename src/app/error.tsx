"use client";

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="auth-page">
      <section className="auth-card" role="alert">
        <span className="eyebrow">SOMETHING WENT WRONG</span>
        <h1>We couldn’t load this page.</h1>
        <p className="muted">Your information has not been changed by this screen. Try loading the page again.</p>
        <button className="primary-button" type="button" onClick={reset}>Try again <span>↻</span></button>
      </section>
    </main>
  );
}
