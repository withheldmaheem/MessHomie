import { z } from "zod";

export const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}, "Enter a real calendar date");

export const monthStartSchema = isoDateSchema.refine((value) => value.endsWith("-01"), "Month must start on day 01");
export const dhakaLocalDateTimeSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/).refine((value) => {
  const [date] = value.split("T");
  return isoDateSchema.safeParse(date).success;
}, "Enter a valid local date and time");
export const isoTimeSchema = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);

export function dhakaLocalDateTimeToIso(value: string): string | null {
  if (!dhakaLocalDateTimeSchema.safeParse(value).success) return null;
  const timestamp = new Date(`${value}:00+06:00`);
  return Number.isFinite(timestamp.getTime()) ? timestamp.toISOString() : null;
}
