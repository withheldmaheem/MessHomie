import { describe, expect, it } from "vitest";
import { allocateLargestRemainder, formatPaisa, parseTakaToPaisa } from "./finance";

describe("integer paisa helpers", () => {
  it("parses taka without floating point", () => {
    expect(parseTakaToPaisa("125.50")).toBe(12550n);
    expect(parseTakaToPaisa("0.05")).toBe(5n);
  });
  it("rejects ambiguous or over-precise input", () => {
    expect(() => parseTakaToPaisa("1.005")).toThrow();
    expect(() => parseTakaToPaisa("-5")).toThrow();
    expect(() => parseTakaToPaisa("1,000")).toThrow();
  });
  it("allocates every paisa and resolves ties deterministically", () => {
    const result = allocateLargestRemainder(100n, [
      { userId: "c", weight: 1 }, { userId: "a", weight: 1 }, { userId: "b", weight: 1 },
    ]);
    expect(result.reduce((sum, item) => sum + item.amountPaisa, 0n)).toBe(100n);
    expect(result.find((item) => item.userId === "a")?.amountPaisa).toBe(34n);
    expect(result.find((item) => item.userId === "b")?.amountPaisa).toBe(33n);
    expect(result.find((item) => item.userId === "c")?.amountPaisa).toBe(33n);
  });
  it("falls back to equal weights when all weights are zero", () => {
    const result = allocateLargestRemainder(10n, [
      { userId: "a", weight: 0 }, { userId: "b", weight: 0 },
    ]);
    expect(result.map((item) => item.amountPaisa)).toEqual([5n, 5n]);
  });
  it("formats paisa exactly", () => {
    expect(formatPaisa(123456n)).toContain("1,234.56");
    expect(formatPaisa(-5n)).toContain("-৳0.05");
  });
});
