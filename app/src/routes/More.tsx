import { NAV_GROUPS, OTHERS, SETTINGS, type NavItem } from "../nav";
import { can, moduleOf } from "../data";
import { Icon, isPhone, Page } from "../ui";
import { theme, toggleTheme } from "../frame/theme";

const DOCKED = ["/", "/work/orders", "/workshop", "/mauny"];
/** Every page that isn't on the bar in front of you, grouped: "More" on a phone, "Others" beside the sidebar. */
export default function More() {
  const phone = isPhone.value;
  const main = NAV_GROUPS.flatMap((g) => g.items).filter((n) => !DOCKED.includes(n.href));
  const groups = [...(phone ? [{ label: "", items: [...main, { href: "/alerts", label: "Attention", icon: "bell" }] as NavItem[] }] : []), ...OTHERS]
    .map((g) => ({ ...g, items: g.items.filter((n) => can(moduleOf(n.href))) })).filter((g) => g.items.length);
  const tile = "flex flex-col items-center justify-center gap-2 min-h-[84px] p-2 rounded-[var(--radius-card)] bg-c0 border border-line hover:border-c2 text-[14px] leading-tight font-medium text-center cursor-pointer active:bg-c1";
  const face = (icon: string, label: string) => <><span class="text-acc"><Icon name={icon} size={24} /></span>{label}</>;
  return (
    <Page title={phone ? "More" : "Others"}>
      {groups.map((g) => (
        <section key={g.label} class="flex flex-col gap-2">
          {g.label && <h2 class="t-section">{g.label}</h2>}
          <div class="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
            {g.items.map((n) => <a key={n.href} href={n.href} class={tile}>{face(n.icon, n.label)}</a>)}
            {g.label === "App" && <a href={SETTINGS.href} class={tile}>{face(SETTINGS.icon, SETTINGS.label)}</a>}
            {g.label === "App" && phone && <button onClick={toggleTheme} class={tile}>{face(theme.value === "dark" ? "sun" : "moon", theme.value === "dark" ? "Light" : "Dark")}</button>}
          </div>
        </section>
      ))}
    </Page>
  );
}
