import { WorkspaceShell } from "@/components/workspace-shell";
import { Localized } from "@/components/localized";
export default function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <WorkspaceShell><Localized>{children}</Localized></WorkspaceShell>;
}
