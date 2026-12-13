import Link from "next/link";
const highlights = [
  { title: "Meals", description: "Daily meal planning, meal units and shared meal records.", icon: "◷" },
  { title: "Transparent finance", description: "Deposits, expense reviews and fair month-end allocation.", icon: "৳" },
  { title: "Community", description: "Notices, polls, events and private conversations.", icon: "▤" },
  { title: "Owner controls", description: "Invitations, roles, governance and operational oversight.", icon: "◆" },
];
export default function HomePage() {
  return <main className="landing">
    <nav className="landing-nav"><Link className="brand" href="/"><span className="brand-mark">M</span><span><b>MessHomie</b><small>Smart shared living</small></span></Link><div className="landing-links"><Link href="/auth/sign-in">Sign in</Link><Link href="/auth/sign-up" className="landing-cta">Join with invitation ↗</Link></div></nav>
    <section className="landing-hero"><span className="eyebrow">THE SMARTER WAY TO LIVE TOGETHER</span><h1>One home.<br/><span>Everything in sync.</span></h1><p>Meals, money, responsibilities and everyday moments — organized in one calm, transparent space for shared living.</p><div className="landing-actions"><Link href="/auth/sign-in" className="primary-button">Open your workspace <span>→</span></Link><span className="invite-note">Private by design · Invite only</span></div><div className="landing-stats"><div><b>Multi-mess</b><span>One account, many homes</span></div><div><b>Fair accounting</b><span>Integer paisa ledger</span></div><div><b>Built for Bangladesh</b><span>Asia/Dhaka timezone</span></div></div></section>
    <section className="landing-modules"><div className="section-heading"><div><span className="eyebrow">A SHARED SPACE THAT WORKS</span><h2>Everything has its place.</h2></div></div><div className="module-grid">{highlights.map((item)=><article className="module-card" key={item.title}><span className="module-icon">{item.icon}</span><span className="module-title">{item.title}</span><span className="module-desc">{item.description}</span></article>)}</div></section>
    <footer className="landing-footer"><span>MessHomie © {new Date().getFullYear()}</span><span>Built for better shared living.</span></footer>
  </main>;
}
