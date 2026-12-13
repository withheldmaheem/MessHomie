import { describe, expect, it } from "vitest";
import { extractReceiptFields, normalizeReceiptDigits } from "./receipt-ocr";

describe("Bengali and English receipt OCR parsing", () => {
  it("normalizes Bengali numerals", () => {
    expect(normalizeReceiptDigits("৳ ১,২৫০.৫০ · ১৩/১২/২০২৬")).toBe("৳ 1,250.50 · 13/12/2026");
  });
  it("extracts Bengali totals and day-first dates", () => {
    expect(extractReceiptFields("মেস স্টোর\nমোট: ১,২৫০.৫০\nতারিখ: ১৩/১২/২০২৬")).toEqual({
      merchant: "মেস স্টোর",
      amount: "1250.50",
      date: "2026-12-13",
    });
  });
  it("extracts English totals and ISO dates", () => {
    expect(extractReceiptFields("Campus Grocery\nGrand Total: 890.00\nDate: 2026-02-28")).toEqual({
      merchant: "Campus Grocery",
      amount: "890.00",
      date: "2026-02-28",
    });
  });
  it("does not accept impossible receipt dates", () => {
    expect(extractReceiptFields("Shop\nTotal: 100\nDate: 31/02/2026").date).toBeNull();
  });
});
