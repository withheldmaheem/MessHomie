import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { canAccessModule, getModule, getVisibleModules, modules } from "./modules";

describe("module registry and role visibility", () => {
  it("has unique module ids and hrefs", () => {
    expect(new Set(modules.map((item) => item.id)).size).toBe(modules.length);
    expect(new Set(modules.map((item) => item.href)).size).toBe(modules.length);
  });
  it("maps every advertised module to a real App Router page", () => {
    for (const item of modules) {
      const pagePath = item.id === "overview" ? join(process.cwd(), "src/app/app/page.tsx") : join(process.cwd(), "src/app/app", item.id, "page.tsx");
      expect(existsSync(pagePath), `Missing route page for ${item.id}: ${pagePath}`).toBe(true);
      expect(getModule(item.id)).toEqual(item);
    }
  });
  it("shows only member-safe modules to a regular member", () => {
    const ids = getVisibleModules("member").map((item) => item.id);
    expect(ids).toContain("meals");
    expect(ids).toContain("reports");
    expect(ids).not.toContain("manager");
    expect(ids).not.toContain("invitations");
    expect(ids).not.toContain("handover");
    expect(ids).not.toContain("owner");
  });
  it("shows manager operations but never owner-only controls to managers", () => {
    for (const role of ["first_manager", "second_manager"]) {
      const ids = getVisibleModules(role).map((item) => item.id);
      expect(ids).toContain("manager");
      expect(ids).toContain("invitations");
      expect(ids).toContain("handover");
      expect(ids).not.toContain("owner");
    }
  });
  it("shows all modules to the Owner", () => {
    expect(getVisibleModules("owner")).toHaveLength(modules.length);
  });
  it("denies unknown and archived roles", () => {
    expect(canAccessModule("member", "archived_member")).toBe(false);
    expect(canAccessModule("owner", "first_manager")).toBe(false);
    expect(getModule("not-a-real-module")).toBeUndefined();
  });
});
