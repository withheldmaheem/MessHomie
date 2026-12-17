import type { Metadata } from "next";
import Link from "next/link";
import { ModuleIcon } from "@/components/module-icon";
import { BrandMark } from "@/components/brand-mark";

const highlights = [
  { title: "Meals", description: "Daily meal planning, meal units and shared meal records.", icon: "meals" },
  { title: "Transparent finance", description: "Deposits, expense reviews and fair month-end allocation.", icon: "finance" },
  { title: "Community", description: "Notices, polls, events and private conversations.", icon: "feed" },
  { title: "Owner controls", description: "Invitations, roles, governance and operational oversight.", icon: "owner" },
];

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://messhomie.vercel.app").replace(/\/$/, "");

export const metadata: Metadata = {
  alternates: { canonical: siteUrl, languages: { "en-US": siteUrl, "bn-BD": `${siteUrl}/bn`, "x-default": siteUrl } },
};
const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      name: "MessHomie",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      description: "A shared-living workspace for meal accounting, bazar coordination, deposits and household expenses.",
      ...(siteUrl ? { url: siteUrl } : {}),
    },
    {
      "@type": "Organization",
      name: "MessHomie",
      ...(siteUrl ? { url: siteUrl } : {}),
    },
  ],
};

export default function HomePage() {
  return <main className="landing">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
    <nav className="landing-nav"><Link className="brand" href="/"><span className="brand-mark"><BrandMark size={28} /></span><span><b>MessHomie</b><small>Smart shared living</small></span></Link><div className="landing-links"><Link href="/features">Features</Link><Link href="/help">Help</Link><Link href="/auth/sign-in">Sign in</Link><Link href="/auth/sign-up" className="landing-cta">Join with invitation <ModuleIcon name="arrow-up-right" size={14} /></Link></div></nav>
    <section className="landing-hero"><span className="eyebrow">THE SMARTER WAY TO LIVE TOGETHER</span><h1>One home.<br/><span>Everything in sync.</span></h1><p>Meals, money, responsibilities and everyday moments — organized in one calm, transparent space for shared living.</p><div className="landing-actions"><Link href="/auth/sign-in" className="primary-button">Open your workspace <span>→</span></Link><span className="invite-note">Private by design · Invite only</span></div><div className="landing-stats"><div><b>Multi-mess</b><span>One account, many homes</span></div><div><b>Fair accounting</b><span>Integer paisa ledger</span></div><div><b>Built for Bangladesh</b><span>Asia/Dhaka timezone</span></div></div></section>
    <section className="landing-modules"><div className="section-heading"><div><span className="eyebrow">A SHARED SPACE THAT WORKS</span><h2>Everything has its place.</h2></div></div><div className="module-grid">{highlights.map((item)=><article className="module-card" key={item.title}><span className="module-icon"><ModuleIcon name={item.icon} size={21} /></span><span className="module-title">{item.title}</span><span className="module-desc">{item.description}</span></article>)}</div></section>
    <section className="landing-modules" aria-labelledby="mess-management-heading">
      <div className="section-heading"><div><span className="eyebrow">MADE FOR SHARED LIVING</span><h2 id="mess-management-heading">Mess management with clear, shared records.</h2></div></div>
      <div className="content-panel">
        <p>Running a shared home means keeping track of everyday tasks as well as money. MessHomie brings meal planning, bazar responsibilities, member deposits and shared expenses into one organized workspace. Members can understand what has been recorded, while Owners and Managers can coordinate the work that keeps a mess running.</p>
        <h3>Meal accounting that everyone can follow</h3>
        <p>Record daily meals using flexible meal units, review meal entries and calculate a fair meal rate from approved shared expenses. Clear records help members understand how meal activity affects the monthly account. Configurable meal patterns and cut-off rules support the routines of different households.</p>
        <h3>Organized bazar and expense approvals</h3>
        <p>Plan shopping, assign bazar duties, record actual item costs and attach receipts to expense submissions. Submitted expenses can go through an independent review before approved amounts enter the shared ledger. This separation helps keep everyday purchases visible and financial decisions accountable.</p>
        <h3>Shared communication and responsibilities</h3>
        <p>Keep notices, polls, events, documents and member conversations connected to the same workspace. Invitation-based registration helps an Owner or Manager bring the right people into a private mess. Role-based access keeps management controls separate from ordinary member tasks.</p>
        <h3>Designed around shared living in Bangladesh</h3>
        <p>MessHomie supports the practical routines of shared accommodation, including amounts recorded in taka, integer-paisa accounting and the Asia/Dhaka time zone. Whether a household is coordinating meals, checking deposits or reviewing a month-end balance, the goal is a consistent record that members can understand.</p>
        <h3>Frequently asked questions</h3>
        <details><summary>Who can create a MessHomie account?</summary><p>Registration is invitation-only. Ask the Owner or Manager of your mess for a valid invitation link.</p></details>
        <details><summary>Can members review meal and expense records?</summary><p>Members can access the workspace information permitted by their role and mess membership. Financial submissions follow the workspace approval process.</p></details>
        <details><summary>Does MessHomie support more than one mess?</summary><p>The application supports an account working with multiple mess workspaces, subject to membership and access permissions.</p></details>
      </div>
    </section>
    <footer className="landing-footer"><span>MessHomie © {new Date().getFullYear()}</span><span><Link href="/features">Features</Link> · <Link href="/help">Help & FAQ</Link> · Built for better shared living.</span></footer>
  </main>;
}
