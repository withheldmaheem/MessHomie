export type MessRole = "owner" | "first_manager" | "second_manager" | "member" | "archived_member";

export function resolveEffectiveMessRole(membershipRole: string, appointmentRole?: string | null): MessRole {
  if (membershipRole === "owner") return "owner";
  if (membershipRole === "archived_member") return "archived_member";
  if (appointmentRole === "first_manager" || appointmentRole === "second_manager") return appointmentRole;
  return "member";
}
