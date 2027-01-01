import type { Tab } from "./ui";

export type NavItem = { href: string; label: string; icon: string };

/** The whole menu: same six on the sidebar and the phone bar. Everything else is a tab inside one of them, or under your picture. */
export const NAV: NavItem[] = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/work", label: "Production", icon: "printer" },
  { href: "/quotation", label: "Sales", icon: "receipt" },
  { href: "/workshop", label: "Store", icon: "spool" },
  { href: "/mauny", label: "Mauny", icon: "money" },
  { href: "/calculator", label: "Others", icon: "grid" },
];
/** Under your picture, top right. */
export const YOURS: NavItem[] = [
  { href: "/settings", label: "Settings", icon: "settings" },
  { href: "/logs", label: "Logs", icon: "list" },
  { href: "/bin", label: "Bin", icon: "bin" },
];

/* `more`: opened now and then, so it always waits under "More" at the end of the bar. */
export const SALES_TABS: Tab[] = [
  { href: "/quotation", label: "Quotation", icon: "doc" },
  { href: "/work/invoice", label: "Invoice", icon: "receipt" },
  { href: "/work/clients", label: "Clients", icon: "user" },
  { href: "/retail", label: "Shop Retail", icon: "shop" },
];

export const WORKSHOP_TABS: Tab[] = [
  { href: "/workshop", label: "Filament", icon: "spool" },
  { href: "/workshop/parts", label: "Parts", icon: "wrench" },
  { href: "/workshop/packing", label: "Packing stock", icon: "box" },
  { href: "/workshop/printers", label: "Printers", icon: "printer" },
  { href: "/nexder", label: "Nexder", icon: "nexder" },
  { href: "/workshop/audit", label: "Stock audit", icon: "check", more: true },
  { href: "/workshop/movements", label: "Stock ledger", icon: "list", more: true },
  { href: "/workshop/consumption", label: "Consumption", icon: "hourglass", more: true },
  { href: "/workshop/prices", label: "Prices", icon: "cash", more: true },
  { href: "/work/failures", label: "Failures", icon: "alert", more: true },
];

export const MAUNY_TABS: Tab[] = [
  { href: "/mauny", label: "Overview", icon: "grid" },
  { href: "/mauny/daybook", label: "Day book", icon: "calendar", group: "Daily" },
  { href: "/mauny/purchases", label: "Purchases", icon: "truck", group: "Daily" },
  { href: "/mauny/finance", label: "Finance", icon: "wallet", group: "Accounts" },
  { href: "/mauny/books", label: "Books", icon: "archive", group: "Accounts" },
  { href: "/mauny/gst", label: "GST desk", icon: "stamp", group: "Accounts" },
  { href: "/mauny/reports", label: "Reports", icon: "trend", group: "Accounts" },
  { href: "/mauny/goals", label: "Goals", icon: "star", more: true },
  { href: "/mauny/accounts", label: "Wallets", icon: "money", more: true },
];

export const OTHERS_TABS: Tab[] = [
  { href: "/calculator", label: "Nexcal", icon: "calc" },
  { href: "/calculator/settings", label: "Pricing settings", icon: "settings" },
  { href: "/work/documents", label: "Documents", icon: "folder" },
];

export const SETTINGS_TABS: Tab[] = [
  { href: "/settings", label: "Profile", icon: "user" },
  { href: "/settings/users", label: "Team & users", icon: "shield" },
  { href: "/settings/business", label: "Business profile", icon: "home" },
  { href: "/settings/rates", label: "Rates & prices", icon: "cash" },
  { href: "/settings/integrations", label: "Integrations", icon: "link" },
];

/** The pages that sit together with this one: the phone's page menu. */
export const pagesOf = (path: string): Tab[] => [SALES_TABS, WORKSHOP_TABS, MAUNY_TABS, OTHERS_TABS].find((l) => l.some((t) => path === t.href || path.startsWith(t.href + "/"))) ?? [];
/** Which of the six a page belongs to. */
export function sectionOf(path: string): string {
  const at = (tabs: { href: string }[]) => tabs.some((t) => path === t.href || path.startsWith(t.href + "/"));
  return path === "/" || path === "/todo" || path === "/more" ? "/" : at(MAUNY_TABS) ? "/mauny" : at(WORKSHOP_TABS) ? "/workshop" : at(OTHERS_TABS) ? "/calculator" : at(SALES_TABS) || path === "/work/quotes" ? "/quotation" : path.startsWith("/work") ? "/work" : "";
}
