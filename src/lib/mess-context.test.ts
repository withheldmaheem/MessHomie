import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("mess role resolution", () => {
  it("filters memberships by the authenticated user before deriving a role", () => {
    const source = readFileSync(join(process.cwd(), "src/lib/mess-context.ts"), "utf8");
    expect(source).toContain('.eq("user_id", user.id)');
    expect(source).toContain('.eq("status", "active")');
    expect(source.indexOf('.eq("user_id", user.id)')).toBeLessThan(source.indexOf('.eq("status", "active")'));
  });
});
