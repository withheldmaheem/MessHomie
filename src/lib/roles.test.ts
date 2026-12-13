import { describe, expect, it } from "vitest";
import { resolveEffectiveMessRole } from "./roles";

describe("effective mess role", () => {
  it("keeps the permanent Owner role", () => {
    expect(resolveEffectiveMessRole("owner", "first_manager")).toBe("owner");
  });
  it("grants Manager only from a current appointment", () => {
    expect(resolveEffectiveMessRole("member", "first_manager")).toBe("first_manager");
    expect(resolveEffectiveMessRole("member", "second_manager")).toBe("second_manager");
    expect(resolveEffectiveMessRole("first_manager", null)).toBe("member");
    expect(resolveEffectiveMessRole("second_manager", null)).toBe("member");
  });
  it("preserves archived membership state", () => {
    expect(resolveEffectiveMessRole("archived_member", null)).toBe("archived_member");
  });
});
