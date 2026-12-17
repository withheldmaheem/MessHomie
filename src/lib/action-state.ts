import type { ZodError } from "zod";

export type FormActionState = {
  ok: boolean;
  fieldErrors: Record<string, string>;
  message?: string;
};

export const INITIAL_FORM_ACTION_STATE: FormActionState = { ok: false, fieldErrors: {} };

export function zodFieldErrors(error: ZodError): FormActionState {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && !fieldErrors[field]) fieldErrors[field] = issue.message;
  }
  return { ok: false, fieldErrors, message: "Please correct the highlighted fields." };
}

export function formError(message: string): FormActionState {
  return { ok: false, fieldErrors: {}, message };
}
