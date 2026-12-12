const modules = [
  { title: "Meals", detail: "Daily meal planning and attendance", icon: "01" },
  { title: "Bazar", detail: "Shopping, receipts and shared costs", icon: "02" },
  { title: "Accounts", detail: "Transparent deposits and expenses", icon: "03" },
  { title: "Community", detail: "Notices, polls and conversations", icon: "04" },
];

export default function HomePage() {
  return (
    <main className="shell">
      <nav className="topbar" aria-label="Main navigation">
        <a className="brand" href="/" aria-label="MessHub home"><span className="brand-mark">M</span> MessHub</a>
        <span className="topbar-note">YOUR SHARED LIVING SPACE</span>
        <button className="mode-button" type="button" aria-label="Theme preference">◐</button>
      </nav>

      <section className="hero">
        <div className="eyebrow"><span className="status-dot" /> THE SMARTER WAY TO LIVE TOGETHER</div>
        <h1>One home.<br /><span>Everything in sync.</span></h1>
        <p className="hero-copy">Meals, money, responsibilities and everyday moments — organized in one calm, transparent space.</p>
        <div className="hero-actions">
          <a className="primary-button" href="#workspace">Explore workspace <span aria-hidden="true">↗</span></a>
          <span className="invite-note">Private by design · Invite only</span>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="orbit orbit-one" /><div className="orbit orbit-two" />
          <div className="art-card"><span className="art-label">THIS MONTH</span><strong>৳ 12,450</strong><span className="art-caption">Shared expenses tracked</span><div className="art-bars"><i /><i /><i /><i /><i /><i /><i /></div></div>
          <div className="floating-chip chip-top">✳ &nbsp;Fair & transparent</div>
          <div className="floating-chip chip-bottom">✓ &nbsp;Everyone in the loop</div>
          <div className="art-spark">✳</div>
        </div>
      </section>

      <section className="workspace" id="workspace">
        <div className="section-heading"><div><span className="eyebrow">YOUR MESS, AT A GLANCE</span><h2>Everything has its place.</h2></div><span className="section-count">01 — 04</span></div>
        <div className="module-grid">
          {modules.map((item) => <article className="module-card" key={item.title}><span className="module-number">{item.icon}</span><div><h3>{item.title}</h3><p>{item.detail}</p></div><span className="module-arrow" aria-hidden="true">↗</span></article>)}
        </div>
      </section>
      <footer><span>MessHub © {new Date().getFullYear()}</span><span>Built for better shared living.</span></footer>
    </main>
  );
}
