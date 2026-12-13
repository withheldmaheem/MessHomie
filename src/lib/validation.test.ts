import { describe, expect, it } from "vitest";
import { dhakaLocalDateTimeSchema, dhakaLocalDateTimeToIso, isoDateSchema, isoTimeSchema, monthStartSchema } from "./validation";

describe("calendar and Dhaka time validation", () => {
  it("accepts real ISO calendar dates including leap days", () => {
    expect(isoDateSchema.safeParse("2024-02-29").success).toBe(true);
    expect(isoDateSchema.safeParse("2026-12-13").success).toBe(true);
  });
  it("rejects impossible dates and malformed values", () => {
    for (const value of ["2025-02-29", "2026-02-30", "2026-13-01", "2026-00-10", "2026-1-01", "2026-12-1"]) {
      expect(isoDateSchema.safeParse(value).success).toBe(false);
    }
  });
  it("accepts only first-of-month accounting periods", () => {
    expect(monthStartSchema.safeParse("2026-12-01").success).toBe(true);
    expect(monthStartSchema.safeParse("2026-12-13").success).toBe(false);
    expect(monthStartSchema.safeParse("2026-02-30").success).toBe(false);
  });
  it("converts Bangladesh local date-time to the correct UTC instant", () => {
    expect(dhakaLocalDateTimeToIso("2026-12-13T12:30")).toBe("2026-12-13T06:30:00.000Z");
    expect(dhakaLocalDateTimeToIso("2026-02-30T10:00")).toBeNull();
  });
  it("validates local date-time and 24-hour time values", () => {
    expect(dhakaLocalDateTimeSchema.safeParse("2026-12-13T23:59").success).toBe(true);
    expect(dhakaLocalDateTimeSchema.safeParse("2026-02-30T10:00").success).toBe(false);
    expect(dhakaLocalDateTimeSchema.safeParse("2026-12-13T24:00").success).toBe(false);
    expect(isoTimeSchema.safeParse("08:30").success).toBe(true);
    expect(isoTimeSchema.safeParse("24:00").success).toBe(false);
  });
});
