import { notFound } from "next/navigation";
import { getModule } from "@/lib/modules";
export default async function ModulePage({ params }: { params: Promise<{ module: string }> }) {
  const { module: id } = await params;
  const item = getModule(id);
  if (!item || id === "overview") notFound();
  return <div className="page-stack">
    <div className="section-heading"><div><span className="eyebrow">MESSHUB MODULE</span><h1>{item.en}</h1><p className="muted">{item.description}</p></div><span className="module-icon large">{item.icon}</span></div>
    <section className="module-empty"><span className="empty-symbol">{item.icon}</span><h2>{item.en} workspace</h2><p>This module is registered in the workspace. Its complete workflows, data access, permissions and tests are being implemented before this module can be marked complete.</p><span className="status-chip">Implementation in progress</span></section>
  </div>;
}
