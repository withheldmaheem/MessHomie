import { notFound, redirect } from "next/navigation";
import { canAccessModule, getModule } from "@/lib/modules";
import { getCurrentMess } from "@/lib/mess-context";
export default async function ModulePage({ params }: { params: Promise<{ module: string }> }) {
  const { module: id } = await params;
  const item = getModule(id);
  if (!item || id === "overview") notFound();
  const mess = await getCurrentMess();
  if (!mess) redirect("/app/setup");
  if (!canAccessModule(item.access, mess.role)) redirect("/app?error=module-forbidden");
  return <div className="page-stack">
    <div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()}</span><h1>{item.en}</h1><p className="muted">{item.description}</p></div><span className="module-icon large">{item.icon}</span></div>
    <section className="module-empty"><span className="empty-symbol">{item.icon}</span><h2>{item.en} workspace</h2><p>Tenant context is active for {mess.name}. This module&apos;s complete workflows, data access, permissions and tests are being implemented before it can be marked complete.</p><span className="status-chip">Implementation in progress</span></section>
  </div>;
}
