"use client";

import { ActionStateForm } from "@/components/action-state-form";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getVisibleModules } from "@/lib/modules";
import { signOut } from "@/app/auth/actions";

export function WorkspaceShell({ children, role }: { children: React.ReactNode; role: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const visibleModules = getVisibleModules(role);
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [locale, setLocale] = useState<"bn" | "en">("en");
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const savedTheme = localStorage.getItem("messhub-theme");
    const themeCookie = document.cookie.match(/(?:^|; )messhub-theme=(dark|light)(?:;|$)/)?.[1];
    const systemTheme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    const savedLocale = localStorage.getItem("messhub-locale");
    const nextTheme = savedTheme === "dark" || savedTheme === "light" ? savedTheme : themeCookie === "dark" || themeCookie === "light" ? themeCookie : systemTheme;
    const nextLocale = savedLocale === "bn" ? "bn" : "en";
    setTheme(nextTheme);
    setLocale(nextLocale);
    document.documentElement.dataset.theme = nextTheme;
    document.documentElement.lang = nextLocale;
    document.cookie = "messhub-locale=" + nextLocale + "; Path=/; Max-Age=31536000; SameSite=Lax";
  }, []);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    localStorage.setItem("messhub-theme", next);
    document.cookie = "messhub-theme=" + next + "; Path=/; Max-Age=31536000; SameSite=Lax";
  }

  function toggleLocale() {
    const next = locale === "en" ? "bn" : "en";
    setLocale(next);
    document.documentElement.lang = next;
    localStorage.setItem("messhub-locale", next);
    document.cookie = "messhub-locale=" + next + "; Path=/; Max-Age=31536000; SameSite=Lax";
    router.refresh();
  }

  return (
    <div className="workspace">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <aside id="workspace-navigation" className={open ? "sidebar sidebar-open" : "sidebar"}>
        <Link className="brand" href="/app">
          <span className="brand-mark">M</span>
          <span><b>MessHomie</b><small>Smart shared living</small></span>
        </Link>
        <div className="side-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          {visibleModules.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              onClick={() => setOpen(false)}
              className={pathname === item.href ? "nav-link active" : "nav-link"}
              aria-current={pathname === item.href ? "page" : undefined}
            >
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              <span>{locale === "bn" ? item.bn : item.en}</span>
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <span className="avatar" aria-hidden="true">M</span>
          <span className="profile-label"><b>My account</b><small>Mess member</small></span>
          <ActionStateForm stateful={false} action={signOut}><button className="signout" type="submit" aria-label="Sign out">↗</button></ActionStateForm>
        </div>
      </aside>

      {open && <button aria-label="Close navigation" className="scrim" onClick={() => setOpen(false)} />}

      <main className="workspace-main" id="main-content" tabIndex={-1}>
        <header className="topbar">
          <button
            ref={menuButtonRef}
            className="menu-toggle"
            type="button"
            onClick={() => setOpen((current) => !current)}
            aria-label={open ? "Close navigation" : "Open navigation"}
            aria-controls="workspace-navigation"
            aria-expanded={open}
          >
            {open ? "×" : "☰"}
          </button>
          <div className="topbar-copy">
            <span className="eyebrow">MESSHOMIE WORKSPACE</span>
            <strong>Manage your shared living, simply.</strong>
          </div>
          <div className="preference-actions">
            <button type="button" className="preference-button" onClick={toggleLocale} aria-label="Change language">
              {locale === "en" ? "বাংলা" : "English"}
            </button>
            <button type="button" className="preference-button" onClick={toggleTheme} aria-label="Toggle color theme" aria-pressed={theme === "dark"}>
              {theme === "dark" ? "☀" : "☾"}
            </button>
            <Link href="/app/notifications" className="top-action" aria-label="Notifications">♢</Link>
          </div>
        </header>
        <div className="page-content">{children}</div>
      </main>
    </div>
  );
}
