export type WorkspaceRole = "owner" | "first_manager" | "second_manager" | "member" | "archived_member";
export type ModuleAccess = "member" | "manager" | "owner";
type ModuleDefinition = { id: string; href: string; en: string; bn: string; icon: string; description: string; access?: ModuleAccess };
export const modules = [
  { id: "overview", href: "/app", en: "Overview", bn: "সারসংক্ষেপ", icon: "◫", description: "Your mess at a glance" },
  { id: "meals", href: "/app/meals", en: "Meals", bn: "মিল", icon: "◷", description: "Daily meal planning and meal counts" },
  { id: "bazar", href: "/app/bazar", en: "Bazar", bn: "বাজার", icon: "⌑", description: "Shared shopping lists and bazar tracking" },
  { id: "finance", href: "/app/finance", en: "Finance", bn: "হিসাব", icon: "৳", description: "Deposits, expenses, balances and settlements" },
  { id: "feed", href: "/app/feed", en: "Community feed", bn: "কমিউনিটি", icon: "▤", description: "Updates from your mess" },
  { id: "notices", href: "/app/notices", en: "Notices", bn: "নোটিশ", icon: "⚑", description: "Important announcements" },
  { id: "polls", href: "/app/polls", en: "Polls", bn: "ভোট", icon: "☷", description: "Member polls and decisions" },
  { id: "messages", href: "/app/messages", en: "Messages", bn: "বার্তা", icon: "▱", description: "Private and group conversations" },
  { id: "utilities", href: "/app/utilities", en: "Utilities", bn: "ইউটিলিটি", icon: "⌁", description: "Wi-Fi and shared utility records" },
  { id: "events", href: "/app/events", en: "Events", bn: "ইভেন্ট", icon: "▦", description: "Mess events and attendance" },
  { id: "members", href: "/app/members", en: "Members", bn: "সদস্য", icon: "♧", description: "Member directory and roles" },
  { id: "documents", href: "/app/documents", en: "Documents", bn: "ডকুমেন্ট", icon: "▧", description: "Shared document vault" },
  { id: "maintenance", href: "/app/maintenance", en: "Maintenance", bn: "রক্ষণাবেক্ষণ", icon: "⚒", description: "Repairs and maintenance requests" },
  { id: "budget", href: "/app/budget", en: "Budget planner", bn: "বাজেট", icon: "▥", description: "Plan shared spending" },
  { id: "bills", href: "/app/bills", en: "Bill reminders", bn: "বিল রিমাইন্ডার", icon: "◴", description: "Rent and utility due dates" },
  { id: "leave", href: "/app/leave", en: "Leave calendar", bn: "ছুটির ক্যালেন্ডার", icon: "◫", description: "Member leave and meal exclusions" },
  { id: "disputes", href: "/app/disputes", en: "Disputes", bn: "আপত্তি", icon: "⚖", description: "Corrections and dispute resolution" },
  { id: "notifications", href: "/app/notifications", en: "Notifications", bn: "নোটিফিকেশন", icon: "♢", description: "Activity and reminders" },
  { id: "manager", href: "/app/manager", en: "Manager dashboard", bn: "ম্যানেজার", icon: "⌂", description: "Approvals and operations", access: "manager" },
  { id: "governance", href: "/app/governance", en: "Manager nominations", bn: "ম্যানেজার মনোনয়ন", icon: "⚖", description: "Monthly nominations and advisory voting" },
  { id: "invitations", href: "/app/invitations", en: "Invitations & members", bn: "আমন্ত্রণ ও সদস্য", icon: "♧", description: "Invite links and member lifecycle", access: "manager" },
  { id: "ocr", href: "/app/ocr", en: "Receipt OCR", bn: "রসিদ OCR", icon: "▧", description: "Scan and verify receipt expense drafts" },
  { id: "reports", href: "/app/reports", en: "Reports & audit", bn: "রিপোর্ট ও অডিট", icon: "▥", description: "Personal statements and exports" },
  { id: "handover", href: "/app/handover", en: "Manager handover", bn: "ম্যানেজার হ্যান্ডওভার", icon: "⇄", description: "Monthly financial and operational transition", access: "manager" },
  { id: "owner", href: "/app/owner", en: "Owner control", bn: "ওনার কন্ট্রোল", icon: "◆", description: "Mess settings and governance", access: "owner" },
] satisfies readonly ModuleDefinition[];
export type ModuleId = (typeof modules)[number]["id"];
export function canAccessModule(access: ModuleAccess | undefined, role: string): boolean {
  if (access === "owner") return role === "owner";
  if (access === "manager") return ["owner", "first_manager", "second_manager"].includes(role);
  return ["owner", "first_manager", "second_manager", "member"].includes(role);
}
export function getVisibleModules(role: string) {
  return modules.filter((item) => canAccessModule(item.access, role));
}
export function getModule(id: string) { return modules.find((item) => item.id === id); }
