"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { modules } from "@/lib/modules";

export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  return <div className="workspace">
    <aside className={open ? "sidebar sidebar-open" : "sidebar"}>
      <Link className="brand" href="/app"><span className="brand-mark">M</span><span><b>MessHub</b><small>Smart shared living</small></span></Link>
      <div className="side-label">WORKSPACE</div>
      <nav className="side-nav" aria-label="Main navigation">
        {modules.map((item) => <Link key={item.id} href={item.href} onClick={() => setOpen(false)} className={pathname === item.href ? "nav-link active" : "nav-link"}><span className="nav-icon">{item.icon}</span><span>{item.en}</span></Link>)}
      </nav>
      <div className="sidebar-bottom"><span className="avatar">M</span><span className="profile-label"><b>My account</b><small>Mess member</small></span><Link className="signout" href="/auth/sign-in">↗</Link></div>
    </aside>
    {open && <button aria-label="Close navigation" className="scrim" onClick={() => setOpen(false)} />}
    <main className="workspace-main">
      <header className="topbar"><button className="menu-toggle" onClick={() => setOpen(!open)} aria-label="Toggle navigation">☰</button><div><span className="eyebrow">MESSHUB WORKSPACE</span><strong>Manage your shared living, simply.</strong></div><Link href="/app/notifications" className="top-action" aria-label="Notifications">♢</Link></header>
      <div className="page-content">{children}</div>
    </main>
  </div>;
}
