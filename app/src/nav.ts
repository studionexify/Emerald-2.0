import type { Tab } from "./ui";

export type NavItem = { href: string; label: string; icon: string; /** nested under the item above it */ sub?: boolean };

/** Sidebar groups, in the order work moves through the studio. */
export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  { label: "", items: [
    { href: "/", label: "Home", icon: "home" },
    { href: "/todo", label: "To-do", icon: "check" },
  ] },
  { label: "Work", items: [
    { href: "/work/orders", label: "Orders", icon: "work" },
    { href: "/work", label: "Client", icon: "user", sub: true },
    { href: "/work/b2b", label: "Bulk & B2B", icon: "work", sub: true },
    { href: "/work/inhouse", label: "In-house", icon: "wrench", sub: true },
    { href: "/work/warehouse", label: "Warehouse", icon: "box", sub: true },
  ] },
  { label: "Business", items: [
    { href: "/quotation", label: "Quotation", icon: "doc" },
    { href: "/work/invoice", label: "Invoice", icon: "receipt" },
    { href: "/work/clients", label: "Clients", icon: "user" },
    { href: "/retail", label: "Shop Retail", icon: "shop" },
    { href: "/mauny", label: "Mauny", icon: "money" },
  ] },
  { label: "Studio", items: [
    { href: "/workshop", label: "Store", icon: "spool" },
    { href: "/calculator", label: "Nexcal", icon: "calc" },
    { href: "/nexder", label: "Nexder", icon: "nexder" },
  ] },
];
/** Pages opened now and then: one "Others" page off the sidebar, grouped by where they belong. */
export const OTHERS: { label: string; items: NavItem[] }[] = [
  { label: "Order records", items: [
    { href: "/work/bulk", label: "Bulk batches", icon: "rows" },
    { href: "/work/failures", label: "Failures", icon: "alert" },
    { href: "/work/documents", label: "Documents", icon: "file" },
    { href: "/work/archive", label: "Archive", icon: "archive" },
  ] },
  { label: "Stock records", items: [
    { href: "/workshop/audit", label: "Stock audit", icon: "scale" },
    { href: "/workshop/movements", label: "Stock ledger", icon: "list" },
    { href: "/workshop/consumption", label: "Consumption", icon: "trend" },
    { href: "/workshop/prices", label: "Prices", icon: "cash" },
  ] },
  { label: "Money records", items: [
    { href: "/mauny/goals", label: "Goals", icon: "star" },
    { href: "/mauny/accounts", label: "Wallets", icon: "wallet" },
  ] },
  { label: "App", items: [
    { href: "/logs", label: "Logs", icon: "list" },
    { href: "/bin", label: "Bin", icon: "bin" },
  ] },
];
export const SETTINGS: NavItem = { href: "/settings", label: "Settings", icon: "settings" };

export const NAV: NavItem[] = [...NAV_GROUPS.flatMap((g) => g.items.filter((n) => !n.sub)), { href: "/alerts", label: "Attention", icon: "bell" }, ...OTHERS.flatMap((g) => g.items)];

/* `set`: a page shows only the tabs of its own set. `group`: a divider on the bar and a heading under "More". */
const records = (label: string) => OTHERS.find((g) => g.label === label)!.items.map(({ href, label }) => ({ href, label, set: "records" }));

export const WORK_TABS: Tab[] = [
  { href: "/work/orders", label: "Board" },
  { href: "/work", label: "Client", group: "Order type" },
  { href: "/work/b2b", label: "Bulk & B2B", group: "Order type" },
  { href: "/work/inhouse", label: "In-house", group: "Order type" },
  { href: "/work/warehouse", label: "Warehouse", group: "Order type" },
  { href: "/work/production", label: "Production", group: "Stage" },
  { href: "/work/qc", label: "QC", group: "Stage" },
  { href: "/work/packing", label: "Packing", group: "Stage" },
  { href: "/work/shipping", label: "Shipping", group: "Stage" },
  { href: "/quotation", label: "Quotation", set: "sales" },
  { href: "/work/invoice", label: "Invoice", set: "sales" },
  { href: "/work/clients", label: "Clients", set: "sales" },
  ...records("Order records"),
];

export const MAUNY_TABS: Tab[] = [
  { href: "/mauny", label: "Overview" },
  { href: "/mauny/daybook", label: "Day book", group: "Daily" },
  { href: "/mauny/purchases", label: "Purchases", group: "Daily" },
  { href: "/mauny/finance", label: "Finance", group: "Accounts" },
  { href: "/mauny/books", label: "Books", group: "Accounts" },
  { href: "/mauny/gst", label: "GST desk", group: "Accounts" },
  { href: "/mauny/reports", label: "Reports", group: "Accounts" },
  ...records("Money records"),
];

export const WORKSHOP_TABS: Tab[] = [
  { href: "/workshop", label: "Filament", group: "Stock" },
  { href: "/workshop/parts", label: "Parts", group: "Stock" },
  { href: "/workshop/packing", label: "Packing stock", group: "Stock" },
  { href: "/workshop/printers", label: "Printers", group: "Machines" },
  ...records("Stock records"),
];

export const CALC_TABS: Tab[] = [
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
