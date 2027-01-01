import { NAV_GROUPS, OTHERS, SETTINGS, type NavItem } from "../nav";
import { can, moduleOf } from "../data";
import { Icon, isPhone, Page, Waterfall } from "../ui";
import { theme, toggleTheme } from "../frame/theme";

const DOCKED = ["/", "/work/orders", "/workshop", "/mauny"];
/** Every page that isn't on the bar in front of you, grouped: "More" on a phone, "Others" beside the sidebar. */
export default function More() {
  const phone = isPhone.value;
  const main = NAV_GROUPS.flatMap((g) => g.items).filter((n) => !DOCKED.includes(n.href));
  const groups = [...(phone ? [{ label: "", items: [...main, { href: "/alerts", label: "Attention", icon: "bell" }] as NavItem[] }] : []), ...OTHERS]
    .map((g) => ({ ...g, items: g.items.filter((n) => can(moduleOf(n.href))) })).filter((g) => g.items.length);
  const row = "w-full flex items-center gap-3 h-12 md:h-10 px-3.5 text-body font-medium text-left cursor-pointer hover:bg-c1/60 active:bg-c1";
  const face = (icon: string, label: string) => <><span class="text-c2"><Icon name={icon} size={16} /></span><span class="flex-1">{label}</span><span class="max-md:hidden text-c2"><Icon name="right" size={12} /></span></>;
  return (
    <Page title={phone ? "More" : "Others"}>
      <Waterfall min={250} max={4} items={groups.map((g) => [1.3 + g.items.length + (g.label === "App" ? 1 : 0), (
        <section key={g.label} class={phone ? `grid grid-cols-2 gap-px bg-line border border-line rounded-[var(--radius-card)] overflow-hidden [&>*]:bg-c0 ${(g.items.length + (g.label === "App" ? 2 : 0)) % 2 ? "[&>:last-child]:col-span-2" : ""}` : "listbox"}>
          {g.label && <h2 class="t-section px-3.5 h-10 md:h-9 flex items-center bg-panel max-md:col-span-2 max-md:!bg-panel">{g.label}</h2>}
          {g.items.map((n) => <a key={n.href} href={n.href} class={row}>{face(n.icon, n.label)}</a>)}
          {g.label === "App" && <a href={SETTINGS.href} class={row}>{face(SETTINGS.icon, SETTINGS.label)}</a>}
          {g.label === "App" && phone && <button onClick={toggleTheme} class={row}>{face(theme.value === "dark" ? "sun" : "moon", theme.value === "dark" ? "Light mode" : "Dark mode")}</button>}
        </section>)] as [number, preact.ComponentChildren])} />
    </Page>
  );
}
