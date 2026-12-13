"use client";
import { useEffect } from "react";
export function PwaRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let active = true;
    void navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" })
      .then((registration) => {
        if (active) void registration.update().catch(() => undefined);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);
  return null;
}
