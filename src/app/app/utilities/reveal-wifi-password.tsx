"use client";

import { useState } from "react";
import { revealWifiPassword } from "./actions";

export function RevealWifiPassword({ utilityId }: { utilityId: string }) {
  const [value, setValue] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function reveal() {
    setLoading(true);
    setError("");
    try { setValue((await revealWifiPassword(utilityId)) ?? ""); }
    catch { setError("Credential could not be revealed. Contact the mess Owner."); }
    finally { setLoading(false); }
  }
  if (value !== null) return <div className="wifi-secret"><code>{value || "No password stored"}</code><button type="button" className="text-action" onClick={() => setValue(null)}>Hide</button></div>;
  return <div className="wifi-secret"><button type="button" className="secondary-button" onClick={reveal} disabled={loading}>{loading ? "Checking access…" : "Reveal password"}</button>{error && <span role="alert" className="notice-error">{error}</span>}</div>;
}
