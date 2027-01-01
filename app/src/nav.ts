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
    { href: "/quotation", label: "Quotation", icon: "doc" },
    { href: "/work/invoice", label: "Invoice", icon: "receipt" },
  ] },
  { label: "Studio", items: [
    { href: "/workshop", label: "Store", icon: "spool" },
    { href: "/calculator", label: "Nexcal", icon: "calc" },
    { href: "/nexder", label: "Nexder", icon: "nexder" },
  ] },
  { label: "Business", items: [
    { href: "/retail", label: "Shop Retail", icon: "shop" },
    { href: "/mauny", label: "Mauny", icon: "money" },
  ] },
];
/** Housekeeping: small icons at the foot of the sidebar. */
export const NAV_TOOLS: NavItem[] = [
  { href: "/logs", label: "Logs", icon: "list" },
  { href: "/bin", label: "Bin", icon: "bin" },
  { href: "/settings", label: "Settings", icon: "settings" },
];

export const NAV: NavItem[] = [...NAV_GROUPS.flatMap((g) => g.items.filter((n) => !n.sub)), { href: "/alerts", label: "Attention", icon: "bell" }, ...NAV_TOOLS.slice(0, 2)];

export const WORK_TABS = [
  { href: "/work/orders", label: "Board" },
  { href: "/work", label: "Client" },
  { href: "/work/b2b", label: "Bulk & B2B" },
  { href: "/work/inhouse", label: "In-house" },
  { href: "/work/warehouse", label: "Warehouse" },
  { href: "/work/clients", label: "Clients" },
  { href: "/work/production", label: "Production", group: "Stages" },
  { href: "/work/qc", label: "QC", group: "Stages" },
  { href: "/work/packing", label: "Packing", group: "Stages" },
  { href: "/work/invoice", label: "Invoice", group: "Stages" },
  { href: "/work/shipping", label: "Shipping", group: "Stages" },
  { href: "/work/bulk", label: "Bulk batches", group: "Records" },
  { href: "/work/failures", label: "Failures", group: "Records" },
  { href: "/work/documents", label: "Documents", group: "Records" },
  { href: "/work/archive", label: "Archive", group: "Records" },
];

export const MAUNY_TABS = [
  { href: "/mauny", label: "Overview" },
  { href: "/mauny/daybook", label: "Day book" },
  { href: "/mauny/purchases", label: "Purchases" },
  { href: "/mauny/finance", label: "Finance" },
  { href: "/mauny/goals", label: "Goals" },
  { href: "/mauny/books", label: "Books" },
  { href: "/mauny/gst", label: "GST desk" },
  { href: "/mauny/reports", label: "Reports" },
  { href: "/mauny/accounts", label: "Statements & wallets" },
];

export const WORKSHOP_TABS = [
  { href: "/workshop", label: "Filament" },
  { href: "/workshop/printers", label: "Printers" },
  { href: "/workshop/parts", label: "Accessories & parts" },
  { href: "/workshop/packing", label: "Packing stock" },
  { href: "/workshop/audit", label: "Stock audit" },
  { href: "/workshop/movements", label: "Stock ledger" },
  { href: "/workshop/consumption", label: "Consumption" },
  { href: "/workshop/prices", label: "Prices" },
];

export const CALC_TABS = [
  { href: "/calculator", label: "Nexcal · FDM" },
  { href: "/calculator/nexres", label: "NexRes · Resin" },
  { href: "/calculator/settings", label: "Pricing settings" },
];

export const SETTINGS_TABS = [
  { href: "/settings", label: "Profile" },
  { href: "/settings/users", label: "Team & users" },
  { href: "/settings/business", label: "Business profile" },
  { href: "/settings/rates", label: "Rates & prices" },
  { href: "/settings/integrations", label: "Integrations" },
];
