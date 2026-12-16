"use client";
import { useState } from "react";
import { usePathname } from "next/navigation";

export function LocaleSwitcher({ initialLocale }: { initialLocale: "bn" | "en" }) {
  const pathname = usePathname();
  const [locale, setLocale] = useState<"bn" | "en">(initialLocale);
  if (pathname.startsWith("/app")) return null;

  function toggle() {
    const next = locale === "en" ? "bn" : "en";
    setLocale(next);
    localStorage.setItem("messhub-locale", next);
    document.cookie = "messhub-locale=" + next + "; Path=/; Max-Age=31536000; SameSite=Lax";
    window.location.assign(next === "bn" ? "/bn" : "/");
  }

  return <button type="button" className="locale-floating" onClick={toggle} aria-label={locale === "en" ? "Switch language to Bengali" : "Switch language to English"}>{locale === "en" ? "বাংলা" : "English"}</button>;
}
