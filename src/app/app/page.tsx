import Link from "next/link";
import { modules } from "@/lib/modules";
export default function DashboardPage() {
  return <div className="page-stack">
    <section className="welcome-panel"><div><span className="eyebrow">YOUR MESS, IN ONE PLACE</span><h1>Good to have you here.</h1><p>Keep meals, money and everyday mess operations organised together.</p></div><div className="welcome-orbit" aria-hidden="true">M</div></section>
    <div className="section-heading"><div><span className="eyebrow">WORKSPACE</span><h2>All modules</h2></div><span className="muted">Everything you need to run a mess</span></div>
    <section className="module-grid">{modules.filter(m=>m.id!=="overview").map((m)=> <Link href={m.href} className="module-card" key={m.id}><span className="module-icon">{m.icon}</span><span className="module-title">{m.en}</span><span className="module-desc">{m.description}</span><span className="module-arrow">↗</span></Link>)}</section>
  </div>;
}
