"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { getVisibleModules } from "@/lib/modules";
import { signOut } from "@/app/auth/actions";

export function WorkspaceShell({ children, role }: { children: React.ReactNode; role: string }) {
  const pathname = usePathname();\n  const visibleModules = getVisibleModules(role);
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [locale, setLocale] = useState<"bn" | "en">("en");
  useEffect(() => {
    const savedTheme = localStorage.getItem("messhub-theme");
    const savedLocale = localStorage.getItem("messhub-locale");
    const nextTheme = savedTheme === "dark" ? "dark" : "light";
    const nextLocale = savedLocale === "bn" ? "bn" : "en";
    setTheme(nextTheme); setLocale(nextLocale);
    document.documentElement.dataset.theme = nextTheme;
    document.documentElement.lang = nextLocale;
    document.cookie = "messhub-locale=" + nextLocale + "; Path=/; Max-Age=31536000; SameSite=Lax";
  }, []);
  useEffect(() => {
    if (!open) return;
    const handleEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [open]);
  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next); document.documentElement.dataset.theme = next; localStorage.setItem("messhub-theme", next);
  }
  function toggleLocale() {
    const next = locale === "en" ? "bn" : "en";
    setLocale(next); document.documentElement.lang = next; localStorage.setItem("messhub-locale", next); document.cookie = "messhub-locale=" + next + "; Path=/; Max-Age=31536000; SameSite=Lax"; window.location.reload();
  }
  return <div className="workspace">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <aside className={open ? "sidebar sidebar-open" : "sidebar"}>
      <Link className="brand" href="/app"><span className="brand-mark">M</span><span><b>MessHomie</b><small>Smart shared living</small></span></Link>
      <div className="side-label">WORKSPACE</div>
      <nav className="side-nav" aria-label="Main navigation">
        {visibleModules.map((item) => <Link key={item.id} href={item.href} onClick={() => setOpen(false)} className={pathname === item.href ? "nav-link active" : "nav-link"} aria-current={pathname === item.href ? "page" : undefined}><span className="nav-icon" aria-hidden="true">{item.icon}</span><span>{locale === "bn" ? item.bn : item.en}</span></Link>)}
      </nav>
      <div className="sidebar-bottom"><span className="avatar" aria-hidden="true">M</span><span className="profile-label"><b>My account</b><small>Mess member</small></span><form action={signOut}><button className="signout" type="submit" aria-label="Sign out">↗</button></form></div>
    </aside>
    {open && <button aria-label="Close navigation" className="scrim" onClick={() => setOpen(false)} />}
    <main className="workspace-main" id="main-content" tabIndex={-1}>
      <header className="topbar"><button className="menu-toggle" onClick={() => setOpen(!open)} aria-label="Toggle navigation" aria-expanded={open}>☰</button><div><span className="eyebrow">MESSHOMIE WORKSPACE</span><strong>Manage your shared living, simply.</strong></div><div className="preference-actions"><button type="button" className="preference-button" onClick={toggleLocale} aria-label="Change language">{locale === "en" ? "বাংলা" : "English"}</button><button type="button" className="preference-button" onClick={toggleTheme} aria-label="Toggle color theme" aria-pressed={theme === "dark"}>{theme === "dark" ? "☀" : "☾"}</button><Link href="/app/notifications" className="top-action" aria-label="Notifications">♢</Link></div></header>
      <div className="page-content">{children}</div>
    </main>
  </div>;
}
