"use client";

import { ActionStateForm } from "@/components/action-state-form";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { getVisibleModules } from "@/lib/modules";
import { signOut } from "@/app/auth/actions";
import { ModuleIcon } from "@/components/module-icon";
import { BrandMark } from "@/components/brand-mark";

export function WorkspaceShell({ children, role }: { children: React.ReactNode; role: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const visibleModules = getVisibleModules(role);
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [locale, setLocale] = useState<"bn" | "en">("en");
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const activeModule = visibleModules.find((item) => item.href === pathname);
  const closeNavigation = useCallback(() => {
    setOpen(false);
    menuButtonRef.current?.focus();
  }, []);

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
    const main = document.querySelector<HTMLElement>(".workspace-main");
    document.body.style.overflow = "hidden";
    if (main) main.inert = true;
    sidebarRef.current?.querySelector<HTMLElement>("a.nav-link")?.focus();
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeNavigation();
    };
    const handleTab = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !sidebarRef.current) return;
      const focusable = Array.from(sidebarRef.current.querySelectorAll<HTMLElement>(
        'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
      )).filter((element) => element.getClientRects().length > 0);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", handleEscape);
    window.addEventListener("keydown", handleTab);
    return () => {
      document.body.style.overflow = previousOverflow;
      if (main) main.inert = false;
      window.removeEventListener("keydown", handleEscape);
      window.removeEventListener("keydown", handleTab);
    };
  }, [open, closeNavigation]);

  useEffect(() => {
    if (open) closeNavigation();
  }, [pathname, open, closeNavigation]);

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
      <aside ref={sidebarRef} id="workspace-navigation" className={open ? "sidebar sidebar-open" : "sidebar"} role={open ? "dialog" : undefined} aria-modal={open ? true : undefined} aria-label="Workspace navigation">
        <Link className="brand" href="/app">
          <span className="brand-mark"><BrandMark size={28} /></span>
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
              <span className="nav-icon"><ModuleIcon name={item.icon} size={18} /></span>
              <span>{locale === "bn" ? item.bn : item.en}</span>
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <span className="avatar" aria-hidden="true">M</span>
          <span className="profile-label"><b>My account</b><small>Mess member</small></span>
          <ActionStateForm action={signOut}><button className="signout" type="submit" aria-label="Sign out"><ModuleIcon name="logout" size={18} /></button></ActionStateForm>
        </div>
      </aside>

      {open && <button aria-label="Close navigation" className="scrim" onClick={closeNavigation} />}

      <main className="workspace-main" id="main-content" tabIndex={-1} inert={open}>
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
            <ModuleIcon name={open ? "close" : "menu"} size={19} />
          </button>
          <div className="topbar-copy">
            <span className="eyebrow">MESSHOMIE WORKSPACE</span>
            <strong>Manage your shared living, simply.</strong>
            <span className="topbar-page-label">{activeModule ? (locale === "bn" ? activeModule.bn : activeModule.en) : "Overview"}</span>
          </div>
          <div className="preference-actions">
            <button type="button" className="preference-button" onClick={toggleLocale} aria-label="Change language">
              {locale === "en" ? "বাংলা" : "English"}
            </button>
            <button type="button" className="preference-button" onClick={toggleTheme} aria-label="Toggle color theme" aria-pressed={theme === "dark"}>
              <ModuleIcon name={theme === "dark" ? "sun" : "moon"} size={18} />
            </button>
            <Link href="/app/notifications" className="top-action" aria-label="Notifications"><ModuleIcon name="notifications" size={18} /></Link>
          </div>
        </header>
        <div className="page-content">{children}</div>
      </main>
    </div>
  );
}
