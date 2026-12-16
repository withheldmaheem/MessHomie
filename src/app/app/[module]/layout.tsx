import type { Metadata } from "next";

const moduleTitles: Record<string, string> = {
  account: "Account", profile: "Profile", settings: "Settings",
};

export async function generateMetadata({ params }: { params: Promise<{ module: string }> }): Promise<Metadata> {
  const { module } = await params;
  const title = moduleTitles[module] ?? "Workspace module";
  return {
    title,
    description: `Manage your ${title.toLowerCase()} information in your private MessHomie workspace.`,
    robots: { index: false, follow: false },
  };
}

export default function DynamicModuleLayout({ children }: Readonly<{ children: React.ReactNode }>) { return children; }
