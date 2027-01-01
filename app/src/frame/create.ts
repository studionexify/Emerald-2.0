import { navigate } from "../router";

/* Context "+ New": what can be created depends on the section you are in. Each entry opens its page and
   presses that page's own create button (or focuses its entry field), so there is one way to create everything. */
export type NewItem = { label: string; href: string; text?: string; focus?: string; icon: string };
const N = (label: string, href: string, icon: string, how: string): NewItem => (how.startsWith("#") || how.startsWith("[") ? { label, href, icon, focus: how, text: "New entry" /* the phone keeps that form folded: press its button */ } : { label, href, icon, text: how });
const NEW_MAP: [string, NewItem[]][] = [
  ["/work", [N("Order or quotation", "/quotation", "doc", "New quotation"), N("In-house print", "/work", "printer", "In-house print"), N("Invoice", "/work/invoice", "receipt", "New invoice"), N("Client", "/work/clients", "user", "Add client")]],
  ["/workshop", [N("Spool", "/workshop", "box", "Add spool"), N("Printer", "/workshop/printers", "printer", "Add printer"), N("Part", "/workshop/parts", "wrench", "Add part"), N("Packing item", "/workshop/packing", "box", "Add packing item"), N("Stock movement", "/workshop/movements", "rows", "Log movement")]],
  ["/mauny", [N("Entry", "/mauny", "cash", "#mauny-amount"), N("Expense", "/mauny/finance", "wallet", "Add expense"), N("Bank statement", "/mauny/accounts", "doc", "#mauny-statement"), N("Goal", "/mauny/goals", "trend", "New goal")]],
  ["/settings/users", [N("Person", "/settings/users", "user", "Add person")]],
  ["/", [N("Order or quotation", "/quotation", "doc", "New quotation"), N("In-house print", "/work", "printer", "In-house print"), N("Money entry", "/mauny", "cash", "#mauny-amount"), N("Spool", "/workshop", "box", "Add spool")]],
];
export const newFor = (path: string) => (path === "/" ? NEW_MAP.find(([p]) => p === "/")![1] : NEW_MAP.find(([p]) => p !== "/" && (path === p || path.startsWith(p + "/")))?.[1] ?? (path === "/quotation" ? NEW_MAP[0][1] : undefined) ?? NEW_MAP.at(-1)![1]);
export function runNew(it: NewItem) {
  navigate(it.href);
  let n = 0;
  const tick = () => {
    const from = [...document.querySelectorAll("main, header")]; // on a phone the page's buttons sit in the top bar
    if (it.focus) { const el = document.querySelector(it.focus) as HTMLElement | null; if (el) { if (el instanceof HTMLInputElement && el.type === "file") el.click(); else { el.focus(); el.scrollIntoView({ block: "center" }); } return; } }
    if (it.text) { const b = from.flatMap((x) => [...x.querySelectorAll("button, label")]).find((x) => x.textContent?.trim() === it.text) as HTMLElement | undefined; if (b) { b.click(); return; } }
    if (++n < 20) setTimeout(tick, 120);
  };
  setTimeout(tick, 60);
}
