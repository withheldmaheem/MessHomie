import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getModule, modules } from "./modules";

describe("module registry", () => {
  it("has unique module ids and hrefs", () => {
    expect(new Set(modules.map((item) => item.id)).size).toBe(modules.length);
    expect(new Set(modules.map((item) => item.href)).size).toBe(modules.length);
  });

  it("maps every advertised module to a real App Router page", () => {
    for (const item of modules) {
      const pagePath = item.id === "overview"
        ? join(process.cwd(), "src/app/app/page.tsx")
        : join(process.cwd(), "src/app/app", item.id, "page.tsx");
      expect(existsSync(pagePath), `Missing route page for ${item.id}: ${pagePath}`).toBe(true);
      expect(getModule(item.id)).toEqual(item);
    }
  });

  it("does not resolve unknown module ids", () => {
    expect(getModule("not-a-real-module")).toBeUndefined();
  });
});
