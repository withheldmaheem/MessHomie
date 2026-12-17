"use client";

import type { ReactNode } from "react";

const iconShapes: Record<string, ReactNode> = {
  overview: <><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="5" rx="1.5"/><rect x="13" y="10" width="8" height="11" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/></>,
  meals: <><path d="M7 3v7M4 3v4a3 3 0 0 0 6 0V3M7 10v11M17 3v18M17 3c3 2 4 5 4 8h-4"/></>,
  bazar: <><path d="M3 9h18l-2 11H5L3 9Z"/><path d="m6 9 2-5h8l2 5M8 13v3M12 13v3M16 13v3"/></>,
  finance: <><rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18M16 14h2M7 5V3h11"/></>,
  feed: <><path d="M21 11.5a7.5 7.5 0 0 1-7.5 7.5H8l-5 2v-6a7.5 7.5 0 1 1 18.0-3.5Z"/><path d="M8 10h8M8 14h5"/></>,
  notices: <><path d="m3 11 18-7v16L3 13v-2Z"/><path d="m8 15 2 6h4l-2-7M21 10l2-1M21 15l2 1"/></>,
  polls: <><path d="M4 4h16v16H4z"/><path d="m8 12 2.5 2.5L16 9M8 7h3"/></>,
  messages: <><circle cx="12" cy="12" r="9"/><path d="M7 18 4 21v-6M8 10h8M8 14h5"/></>,
  utilities: <><path d="M5 9a11 11 0 0 1 14 0M8 12a6.5 6.5 0 0 1 8 0M11 15a2 2 0 0 1 2 0"/><circle cx="12" cy="19" r="1"/></>,
  events: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18M8 14h3M8 17h6"/></>,
  members: <><path d="M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2"/><circle cx="9.5" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
  documents: <><path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10H3V7Z"/><rect x="8" y="12" width="8" height="7" rx="1.5"/><path d="M10 12v-2a2 2 0 1 1 4 0v2"/></>,
  maintenance: <><path d="M14 6a5 5 0 0 0-6.5 6.5L3 17l4 4 4.5-4.5A5 5 0 0 0 18 10l-3 3-4-4 3-3Z"/></>,
  budget: <><path d="M4 9c0-3 3.5-5 8-5s8 2 8 5v7c0 3-3.5 5-8 5s-8-2-8-5V9Z"/><path d="M4 9c0 2 3.5 4 8 4s8-2 8-4M9 17h6M12 15v4M20 11h2v4h-2"/></>,
  bills: <><rect x="3" y="4" width="14" height="17" rx="2"/><path d="M7 2v4M13 2v4M3 9h14M7 13h5"/><circle cx="18" cy="17" r="4"/><path d="M18 15v2l1.5 1"/></>,
  leave: <><path d="M3 16 21 8M3 16l6 5 12-13-6-5L3 16Z"/><path d="m12 12 3 3M7 17l2 2"/></>,
  disputes: <><path d="M12 3 3 7l9 4 9-4-9-4Z"/><path d="M3 12l9 4 9-4M3 17l9 4 9-4M12 7v14"/></>,
  notifications: <><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></>,
  manager: <><path d="M4 19a8 8 0 1 1 16 0"/><path d="M12 11 16 7M12 11v5"/><circle cx="12" cy="11" r="1"/></>,
  governance: <><path d="M12 3 20 6v6c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6l8-3Z"/><path d="m8.5 12 2.2 2.2 4.8-5"/></>,
  invitations: <><circle cx="9" cy="8" r="4"/><path d="M3 21v-2a6 6 0 0 1 12 0v2M19 8v8M15 12h8"/></>,
  ocr: <><path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4"/><path d="M7 12h10M9 9v6M15 9v6"/></>,
  reports: <><path d="M4 3h12l4 4v14H4z"/><path d="M16 3v5h4M8 16v-3M12 16V9M16 16v-5"/></>,
  handover: <><path d="M7 7h14l-4-4M21 7l-4 4M17 17H3l4 4M3 17l4-4"/></>,
  owner: <><path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z"/></>,
  logout: <><path d="M10 17l5-5-5-5M15 12H3M21 19V5a2 2 0 0 0-2-2h-6"/></>,
  menu: <><path d="M4 6h16M4 12h16M4 18h16"/></>,
  close: <><path d="m18 6-12 12M6 6l12 12"/></>,
  sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42"/></>,
  moon: <><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5 8.5 8.5 0 1 0 20.5 14.5Z"/></>,
  "arrow-up-right": <><path d="M7 17 17 7M7 7h10v10"/></>,
  "arrow-right": <><path d="M5 12h14M13 6l6 6-6 6"/></>,
};

export function ModuleIcon({ name, size = 18, className }: { name: string; size?: number; className?: string }) {
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{iconShapes[name] ?? iconShapes.overview}</svg>;
}
