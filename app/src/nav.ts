import type { Tab } from "./ui";

export type NavItem = { href: string; label: string; icon: string };

/** The whole menu: same five on the sidebar and the phone bar. Everything else is a tab inside one of them, or under your picture. */
export const NAV: NavItem[] = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/work", label: "Production", icon: "printer" },
  { href: "/quotation", label: "Sales", icon: "receipt" },
  { href: "/workshop", label: "Store", icon: "spool" },
  { href: "/mauny", label: "Mauny", icon: "money" },
];
/** Under your picture, top right. */
export const YOURS: NavItem[] = [
  { href: "/settings", label: "Settings", icon: "settings" },
  { href: "/logs", label: "Logs", icon: "list" },
  { href: "/bin", label: "Bin", icon: "bin" },
];

/* `more`: opened now and then, so it always waits under "More" at the end of the bar. */
export const SALES_TABS: Tab[] = [
  { href: "/quotation", label: "Quotation" },
  { href: "/work/invoice", label: "Invoice" },
  { href: "/work/clients", label: "Clients" },
  { href: "/retail", label: "Shop Retail" },
  { href: "/calculator", label: "Nexcal" },
  { href: "/work/documents", label: "Documents", more: true },
];

export const WORKSHOP_TABS: Tab[] = [
  { href: "/workshop", label: "Filament" },
  { href: "/workshop/parts", label: "Parts" },
  { href: "/workshop/packing", label: "Packing stock" },
  { href: "/workshop/printers", label: "Printers" },
  { href: "/nexder", label: "Nexder" },
  { href: "/workshop/audit", label: "Stock audit", more: true },
  { href: "/workshop/movements", label: "Stock ledger", more: true },
  { href: "/workshop/consumption", label: "Consumption", more: true },
  { href: "/workshop/prices", label: "Prices", more: true },
  { href: "/work/failures", label: "Failures", more: true },
];

export const MAUNY_TABS: Tab[] = [
  { href: "/mauny", label: "Overview" },
  { href: "/mauny/daybook", label: "Day book", group: "Daily" },
  { href: "/mauny/purchases", label: "Purchases", group: "Daily" },
  { href: "/mauny/finance", label: "Finance", group: "Accounts" },
  { href: "/mauny/books", label: "Books", group: "Accounts" },
  { href: "/mauny/gst", label: "GST desk", group: "Accounts" },
  { href: "/mauny/reports", label: "Reports", group: "Accounts" },
  { href: "/mauny/goals", label: "Goals", more: true },
  { href: "/mauny/accounts", label: "Wallets", more: true },
];

export const CALC_TABS: Tab[] = [
  { href: "/quotation", label: "‹ Sales" },
  { href: "/calculator", label: "FDM", group: "Calculators" },
  { href: "/calculator/nexres", label: "Resin", group: "Calculators" },
  { href: "/calculator/settings", label: "Pricing settings", group: "Setup" },
];

export const SETTINGS_TABS = [
  { href: "/settings", label: "Profile" },
  { href: "/settings/users", label: "Team & users" },
  { href: "/settings/business", label: "Business profile" },
  { href: "/settings/rates", label: "Rates & prices" },
  { href: "/settings/integrations", label: "Integrations" },
];

/** Which of the five a page belongs to. */
export function sectionOf(path: string): string {
  const at = (tabs: { href: string }[]) => tabs.some((t) => path === t.href || path.startsWith(t.href + "/"));
  return path === "/" || path === "/todo" || path === "/more" ? "/" : at(MAUNY_TABS) ? "/mauny" : at(WORKSHOP_TABS) ? "/workshop" : at(SALES_TABS) || path === "/work/quotes" ? "/quotation" : path.startsWith("/work") ? "/work" : "";
}
