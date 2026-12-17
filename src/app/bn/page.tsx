import type { Metadata } from "next";
import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://messhomie.vercel.app").replace(/\/$/, "");

export const metadata: Metadata = {
  title: "মেস ম্যানেজমেন্ট ও যৌথ হিসাব",
  description: "মিল, বাজার, জমা ও যৌথ খরচের স্বচ্ছ হিসাব রাখুন MessHomie-তে। বাংলাদেশের মেস ও যৌথ বাসস্থানের জন্য সহজ ব্যবস্থাপনা।",
  alternates: { canonical: `${siteUrl}/bn`, languages: { "en-US": siteUrl, "bn-BD": `${siteUrl}/bn`, "x-default": siteUrl } },
  openGraph: { locale: "bn_BD", title: "MessHomie — সহজ মেস ব্যবস্থাপনা", description: "মিল, বাজার ও যৌথ খরচের স্বচ্ছ হিসাব এক জায়গায়।", url: `${siteUrl}/bn` },
};

const features = [
  ["মিলের হিসাব", "দৈনিক মিল, নমনীয় মিল ইউনিট এবং সংশোধনের অনুরোধ রেকর্ড করুন।"],
  ["বাজার ও খরচ", "বাজারের দায়িত্ব ভাগ করুন, রসিদ যুক্ত করুন এবং অনুমোদনের জন্য খরচ জমা দিন।"],
  ["স্বচ্ছ আর্থিক হিসাব", "জমা, অনুমোদিত খরচ, মাসিক বণ্টন ও সেটেলমেন্টের হিসাব দেখুন।"],
  ["মেস কমিউনিটি", "নোটিশ, ভোট, ইভেন্ট, ডকুমেন্ট ও সদস্যদের সঙ্গে বার্তা আদান-প্রদান করুন।"],
];

export default function BengaliHomePage() {
  return <main className="landing" lang="bn">
    <nav className="landing-nav"><Link className="brand" href="/bn"><span className="brand-mark"><BrandMark size={28} /></span><span><b>MessHomie</b><small>আপনার মেস, আপনার মানুষ</small></span></Link><div className="landing-links"><Link href="/features">ফিচার</Link><Link href="/help">সহায়তা</Link><Link href="/auth/sign-in">সাইন ইন</Link><Link href="/auth/sign-up" className="landing-cta">আমন্ত্রণে যুক্ত হন →</Link></div></nav>
    <section className="landing-hero"><span className="eyebrow">একসাথে থাকার আরও সহজ উপায়</span><h1>একটি মেস।<br/><span>সব হিসাব এক জায়গায়।</span></h1><p>মিল, টাকা-পয়সা, বাজারের দায়িত্ব ও প্রতিদিনের কাজ—যৌথ জীবনকে সহজ ও স্বচ্ছ রাখতে সাজানো একটি ব্যক্তিগত ওয়ার্কস্পেস।</p><div className="landing-actions"><Link href="/auth/sign-in" className="primary-button">আপনার ওয়ার্কস্পেস খুলুন <span>→</span></Link><span className="invite-note">ব্যক্তিগত · শুধু আমন্ত্রণে প্রবেশ</span></div><div className="landing-stats"><div><b>স্বচ্ছ হিসাব</b><span>অনুমোদিত লেনদেনের রেকর্ড</span></div><div><b>বাংলাদেশের জন্য</b><span>টাকা ও Asia/Dhaka সময়</span></div><div><b>একটি অ্যাকাউন্ট</b><span>একাধিক মেস ওয়ার্কস্পেস</span></div></div></section>
    <section className="landing-modules"><div className="section-heading"><div><span className="eyebrow">যৌথ জীবনের প্রয়োজনীয় সবকিছু</span><h2>প্রতিটি কাজের নির্দিষ্ট জায়গা।</h2></div></div><div className="module-grid">{features.map(([title,description])=><article className="module-card" key={title}><span className="module-title">{title}</span><span className="module-desc">{description}</span></article>)}</div></section>
    <section className="landing-modules"><div className="content-panel"><h2>মেস ব্যবস্থাপনা, সবার জন্য স্বচ্ছ</h2><p>MessHomie-তে সদস্যরা নিজেদের অনুমোদিত মিল ও আর্থিক রেকর্ড দেখতে পারেন। Owner ও Manager সদস্য, আমন্ত্রণ, নোটিশ এবং দৈনন্দিন কার্যক্রম পরিচালনা করেন।</p><h3>মিল ও বাজারের হিসাব</h3><p>দৈনিক মিল রেকর্ড, বাজারের তালিকা, রসিদ এবং খরচ অনুমোদনের মাধ্যমে মাসিক হিসাব সাজানো যায়। অনুমোদন ছাড়া কোনো জমা বা খরচ চূড়ান্ত লেজারে যুক্ত হয় না।</p><h3>নিরাপদ সদস্য ব্যবস্থাপনা</h3><p>মেসে যুক্ত হতে Owner বা Manager-এর বৈধ আমন্ত্রণ প্রয়োজন। সদস্যের ভূমিকা ও মেসের সদস্যতার ভিত্তিতে তথ্য দেখার অনুমতি নিয়ন্ত্রিত হয়।</p><h3>সাধারণ প্রশ্ন</h3><details><summary>কীভাবে অ্যাকাউন্ট খুলব?</summary><p>আপনার মেসের Owner বা Manager-এর কাছ থেকে আমন্ত্রণ লিংক নিন।</p></details><details><summary>সদস্যরা কি হিসাব দেখতে পারবেন?</summary><p>নিজ নিজ ভূমিকা ও অনুমতি অনুযায়ী সদস্যরা মিল, জমা ও অনুমোদিত খরচের তথ্য দেখতে পারবেন।</p></details></div></section>
    <footer className="landing-footer"><span>MessHomie © {new Date().getFullYear()}</span><span><Link href="/">English</Link> · <Link href="/features">ফিচার</Link> · <Link href="/help">সহায়তা</Link></span></footer>
  </main>;
}
