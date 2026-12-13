import { describe, expect, it } from "vitest";
import { csvCell } from "./csv";

describe("csvCell", () => {
  it("quotes and escapes embedded quotes", () => {
    expect(csvCell('rice "premium"')).toBe('"rice ""premium"""');
  });

  it.each(["=1+1", "+SUM(A1:A2)", "@SUM(A1)", "  =cmd", "-cmd"])(
    "neutralizes formula-like text: %s",
    (value) => {
      expect(csvCell(value)).toBe(`"' ${value.trimStart()}".replace("' ", "'")`);
    },
  );

  it("keeps a negative integer amount numeric", () => {
    expect(csvCell("-12500", false)).toBe('"-12500"');
  });
});
