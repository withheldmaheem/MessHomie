"use client";

export function BrandMark({ size = 24 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
    <path d="M15 47V17h8l9 13 9-13h8v30h-9V31l-8 11-8-11v16z" fill="currentColor" />
    <circle cx="53" cy="11" r="5" fill="#d9f27b" />
  </svg>;
}
