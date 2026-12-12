import Link from "next/link";
import { modules } from "@/lib/modules";
import { getCurrentMess, getUserMesses } from "@/lib/mess-context";
import { setActiveMess } from "./actions";

export default async function DashboardPage() {
  const [mess, messes] = await Promise.all([getCurrentMess(), getUserMesses()]);
  if (!mess) return <div className="page-stack"><section className="welcome-panel"><div><span className="eyebrow">WELCOME TO MESSHUB</span><h1>Start your shared living space.</h1><p>Create your first mess workspace or join one with an invitation.</p><div className="hero-actions"><Link href="/app/setup" className="primary-button">Create a mess <span>→</span></Link></div></div></section></div>;
  return <div className="page-stack">
    <section className="welcome-panel"><div><span className="eyebrow">YOUR MESS WORKSPACE</span><h1>{mess.name}</h1><p>Manage meals, finances and everyday operations for your shared home.</p></div><div className="welcome-orbit" aria-hidden="true">M</div></section>
    {messes.length > 1 && <form action={setActiveMess} className="mess-switcher"><label htmlFor="mess_id">Active workspace</label><select id="mess_id" name="mess_id" defaultValue={mess.id}>{messes.map((item)=><option value={item.id} key={item.id}>{item.name}</option>)}</select><button type="submit">Switch</button></form>}
    <div className="section-heading"><div><span className="eyebrow">WORKSPACE</span><h2>All modules</h2></div><span className="muted">Your role: {mess.role.replaceAll("_"," ")}</span></div>
    <section className="module-grid">{modules.filter(m=>m.id!=="overview").map((m)=> <Link href={m.href} className="module-card" key={m.id}><span className="module-icon">{m.icon}</span><span className="module-title">{m.en}</span><span className="module-desc">{m.description}</span><span className="module-arrow">↗</span></Link>)}</section>
  </div>;
}
