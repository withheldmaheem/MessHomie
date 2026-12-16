"use client";

import { Children, cloneElement, isValidElement, useActionState, type ReactNode } from "react";
import type { FormActionState } from "@/lib/action-state";
import { INITIAL_FORM_ACTION_STATE } from "@/lib/action-state";

type Action = (state: FormActionState, formData: FormData) => Promise<FormActionState>;

function withFieldErrors(children: ReactNode, errors: Record<string, string>): ReactNode {
  return Children.map(children, (child) => {
    if (!isValidElement<{ name?: string; children?: ReactNode; [key: string]: unknown }>(child)) return child;
    const name = typeof child.props.name === "string" ? child.props.name : "";
    const message = name ? errors[name] : undefined;
    const nested = child.props.children ? withFieldErrors(child.props.children, errors) : child.props.children;
    if (["input", "select", "textarea"].includes(String(child.type)) && message) {
      const describedBy = typeof child.props["aria-describedby"] === "string" ? child.props["aria-describedby"] : "";
      return <><>{cloneElement(child, { children: nested, "aria-invalid": true, "aria-describedby": [describedBy, name + "-field-error"].filter(Boolean).join(" ") })}</><p className="field-error" id={name + "-field-error"} role="alert">{message}</p></>;
    }
    if (message && typeof child.type === "function") return cloneElement(child, { serverError: message, children: nested });
    return cloneElement(child, child.props.children ? { children: nested } : {});
  });
}

export function ActionStateForm({ action, className, children }: { action: Action; className?: string; children: ReactNode }) {
  const [state, formAction] = useActionState(action, INITIAL_FORM_ACTION_STATE);
  return <form action={formAction} className={className}>
    {state.message && <p className="notice-error" role="alert">{state.message}</p>}
    {withFieldErrors(children, state.fieldErrors)}
  </form>;
}
