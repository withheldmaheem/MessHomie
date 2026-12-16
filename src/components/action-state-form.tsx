"use client";

import { Children, cloneElement, isValidElement, useActionState, type FormHTMLAttributes, type ReactNode } from "react";
import type { FormActionState } from "@/lib/action-state";
import { INITIAL_FORM_ACTION_STATE } from "@/lib/action-state";

type StatefulAction = (state: FormActionState, formData: FormData) => Promise<FormActionState>;
type LegacyAction = (formData: FormData) => Promise<unknown>;
type Props = Omit<FormHTMLAttributes<HTMLFormElement>, "action"> & {
  action: StatefulAction | LegacyAction;
  stateful?: boolean;
  children: ReactNode;
};

function withFieldErrors(children: ReactNode, errors: Record<string, string>, seen = new Set<string>()): ReactNode {
  return Children.map(children, (child) => {
    if (!isValidElement<{ name?: string; children?: ReactNode; [key: string]: unknown }>(child)) return child;
    const name = typeof child.props.name === "string" ? child.props.name : "";
    const message = name ? errors[name] : undefined;
    const nested = child.props.children ? withFieldErrors(child.props.children, errors, seen) : child.props.children;
    if (["input", "select", "textarea"].includes(String(child.type)) && message) {
      const describedBy = typeof child.props["aria-describedby"] === "string" ? child.props["aria-describedby"] : "";
      const showMessage = !seen.has(name);
      seen.add(name);
      return <><>{cloneElement(child, { "aria-invalid": true, "aria-describedby": [describedBy, name + "-field-error"].filter(Boolean).join(" ") })}</>{showMessage && <p className="field-error" id={name + "-field-error"} role="alert">{message}</p>}</>;
    }
    if (message && typeof child.type === "function") {
      const showMessage = !seen.has(name);
      seen.add(name);
      return cloneElement(child, { serverError: showMessage ? message : undefined });
    }
    return cloneElement(child, child.props.children ? { children: nested } : {});
  });
}

export function ActionStateForm({ action, stateful = true, className, children, ...formProps }: Props) {
  const [state, formAction] = useActionState(async (previous: FormActionState, formData: FormData): Promise<FormActionState> => {
    if (stateful) return (action as StatefulAction)(previous, formData);
    await (action as LegacyAction)(formData);
    return previous;
  }, INITIAL_FORM_ACTION_STATE);
  return <form {...formProps} action={formAction} className={className}>
    {state.message && <p className="notice-error" role="alert">{state.message}</p>}
    {withFieldErrors(children, state.fieldErrors)}
  </form>;
}
