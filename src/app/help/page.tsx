import type { Metadata } from "next";
import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://messhomie.vercel.app").replace(/\/$/, "");
export const metadata: Metadata = {
  title: "Help and frequently asked questions",
  description: "Learn how MessHomie invitations, roles, meal records, expense approvals and shared finance work.",
  alternates: { canonical: `${siteUrl}/help` },
};

export default function HelpPage() {
  return <main className="landing"><nav className="landing-nav"><Link className="brand" href="/"><span className="brand-mark"><BrandMark size={28} /></span><span><b>MessHomie</b><small>Smart shared living</small></span></Link><div className="landing-links"><Link href="/">Home</Link><Link href="/features">Features</Link><Link href="/auth/sign-in">Sign in</Link></div></nav><section className="landing-hero"><span className="eyebrow">HELP CENTER</span><h1>Clear answers<br/><span>for shared living.</span></h1><p>Quick guidance about joining a mess, keeping records and using your workspace.</p></section><section className="landing-modules"><div className="content-panel"><h2>Frequently asked questions</h2><h3>How do I create an account?</h3><p>MessHomie is invitation-only. Ask the Owner or Manager of your mess for a valid invitation link, then <Link href="/auth/sign-up">create your account</Link>.</p><h3>Who can approve expenses?</h3><p>Expense submissions follow the workspace&apos;s independent review rules. A person cannot approve their own submission where maker-checker approval applies.</p><h3>When does an expense enter the monthly ledger?</h3><p>An expense is submitted for review first. Only an approved record is posted to the shared ledger and used in applicable accounting calculations.</p><h3>Can members edit meal records after the cutoff?</h3><p>Normal meal changes are governed by the configured cutoff. Where available, members can request a correction for review rather than bypassing the cutoff.</p><h3>Who can see private workspace information?</h3><p>Access depends on authentication, role permissions and membership in the relevant mess. Search engine noindex directives are not an access-control mechanism.</p><h3>Where can I learn about the modules?</h3><p>Visit the <Link href="/features">features overview</Link> for meal accounting, bazar, finance and community tools, or return to the <Link href="/">MessHomie home page</Link>.</p></div></section><footer className="landing-footer"><span>MessHomie © {new Date().getFullYear()}</span><span><Link href="/">Home</Link> · <Link href="/features">Features</Link></span></footer></main>;
}
