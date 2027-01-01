import { navigate } from "../router";

/* Context "+ New": what can be created depends on the section you are in. Each entry opens its page and
   presses that page's own create button (or focuses its entry field), so there is one way to create everything. */
export type NewItem = { label: string; href: string; text?: string; focus?: string; icon: string };
const N = (label: string, href: string, icon: string, how: string): NewItem => (how.startsWith("#") || how.startsWith("[") ? { label, href, icon, focus: how } : { label, href, icon, text: how });
const NEW_MAP: [string, NewItem[]][] = [
  ["/work", [N("Order", "/work/orders", "box", "New order"), N("Quotation", "/quotation", "doc", "New quotation"), N("Invoice", "/work/invoice", "receipt", "New invoice"), N("Bulk order", "/work/bulk", "work", "New bulk order"), N("Print job", "/work/production", "printer", "New job"), N("Client", "/work/clients", "user", "Add client")]],
  ["/workshop", [N("Spool", "/workshop", "box", "Add spool"), N("Printer", "/workshop/printers", "printer", "Add printer"), N("Part", "/workshop/parts", "wrench", "Add part"), N("Packing item", "/workshop/packing", "box", "Add packing item"), N("Stock movement", "/workshop/movements", "rows", "Log movement")]],
  ["/mauny", [N("Entry", "/mauny", "cash", "#mauny-amount"), N("Expense", "/mauny/finance", "wallet", "Add expense"), N("Bank statement", "/mauny/accounts", "doc", "#mauny-statement"), N("Goal", "/mauny/goals", "trend", "New goal")]],
  ["/todo", [N("Task", "/todo", "check", "#todo-add")]],
  ["/settings/users", [N("Person", "/settings/users", "user", "Add person")]],
  ["/", [N("Order", "/work/orders", "box", "New order"), N("Quotation", "/quotation", "doc", "New quotation"), N("Money entry", "/mauny", "cash", "#mauny-amount"), N("Task", "/todo", "check", "#todo-add"), N("Spool", "/workshop", "box", "Add spool")]],
];
export const newFor = (path: string) => (path === "/" ? NEW_MAP.find(([p]) => p === "/")![1] : NEW_MAP.find(([p]) => p !== "/" && (path === p || path.startsWith(p + "/")))?.[1] ?? NEW_MAP.at(-1)![1]);
export function runNew(it: NewItem) {
  navigate(it.href);
  let n = 0;
  const tick = () => {
    const main = document.querySelector("main");
    if (it.focus) { const el = document.querySelector(it.focus) as HTMLElement | null; if (el) { if (el instanceof HTMLInputElement && el.type === "file") el.click(); else { el.focus(); el.scrollIntoView({ block: "center" }); } return; } }
    else { const b = main && [...main.querySelectorAll("button, label")].find((x) => x.textContent?.trim() === it.text) as HTMLElement | undefined; if (b) { b.click(); return; } }
    if (++n < 20) setTimeout(tick, 120);
  };
  setTimeout(tick, 60);
}
