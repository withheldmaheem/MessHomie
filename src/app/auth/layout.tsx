import { cookies } from "next/headers";
import { Localized } from "@/components/localized";

export default async function AuthLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = (await cookies()).get("messhub-locale")?.value === "bn" ? "bn" : "en";
  return <Localized locale={locale}>{children}</Localized>;
}
