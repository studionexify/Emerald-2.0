import { NAV, NAV_TOOLS } from "../nav";
import { can, moduleOf } from "../data";
import { Icon, Page } from "../ui";
import { theme, toggleTheme } from "../frame/theme";

/** Phone launcher: everything that isn't on the dock, one thumb-sized tile each. */
export default function More() {
  const docked = ["/", "/work/orders", "/workshop", "/mauny"];
  const items = [...NAV.filter((n) => !docked.includes(n.href)), NAV_TOOLS.at(-1)!].filter((n) => can(moduleOf(n.href)));
  const tile = "flex flex-col items-center justify-center gap-2 min-h-24 p-2 rounded-[var(--radius-card)] bg-c0 border border-line text-[14px] font-medium text-center cursor-pointer active:bg-c1";
  return (
    <Page title="More">
      <div class="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
        {items.map((n) => <a key={n.href} href={n.href} class={tile}><span class="text-acc"><Icon name={n.icon} size={24} /></span>{n.label}</a>)}
        <button onClick={toggleTheme} class={tile}><span class="text-acc"><Icon name={theme.value === "dark" ? "sun" : "moon"} size={24} /></span>{theme.value === "dark" ? "Light" : "Dark"}</button>
      </div>
    </Page>
  );
}
