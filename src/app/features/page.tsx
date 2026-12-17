import type { Metadata } from "next";
import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://messhomie.vercel.app").replace(/\/$/, "");
export const metadata: Metadata = {
  title: "Features",
  description: "Explore MessHomie's meal accounting, bazar planning, shared finance, member communication and role-based workspace features.",
  alternates: { canonical: `${siteUrl}/features` },
};

const items = [
  ["Meal accounting", "Record daily meals, flexible meal units, guest meals and correction requests. Meal cutoffs and approval rules keep the register consistent."],
  ["Bazar and receipts", "Create shopping lists, assign duties, record actual costs and attach receipts before submitting an expense for review."],
  ["Shared finance", "Track deposits, approved expenses, account balances, monthly allocations and settlements with an auditable ledger."],
  ["Community tools", "Coordinate notices, polls, events, messages, documents and maintenance requests in one workspace."],
  ["Role-based operations", "Owners, Managers and members receive controls based on their role and mess membership."],
];
export default function FeaturesPage() {
  return <main className="landing"><nav className="landing-nav"><Link className="brand" href="/"><span className="brand-mark"><BrandMark size={28} /></span><span><b>MessHomie</b><small>Smart shared living</small></span></Link><div className="landing-links"><Link href="/">Home</Link><Link href="/help">Help</Link><Link href="/auth/sign-in">Sign in</Link></div></nav><section className="landing-hero"><span className="eyebrow">MESSHOMIE FEATURES</span><h1>Shared living,<br/><span>organized together.</span></h1><p>Tools for meal records, shopping, shared money and the people who keep a mess running.</p></section><section className="landing-modules"><div className="module-grid">{items.map(([title,description])=><article className="module-card" key={title}><span className="module-title">{title}</span><span className="module-desc">{description}</span></article>)}</div></section><section className="landing-modules"><div className="content-panel"><h2>One private workspace for your mess</h2><p>Registration is invitation-only. Your workspace is private, and access is governed by account authentication, role permissions and mess membership.</p><p><Link href="/help">Read the help and frequently asked questions</Link> or <Link href="/auth/sign-up">join with an invitation</Link>.</p></div></section><footer className="landing-footer"><span>MessHomie © {new Date().getFullYear()}</span><span><Link href="/">Home</Link> · <Link href="/help">Help</Link></span></footer></main>;
}
