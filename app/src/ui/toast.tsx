import { signal } from "@preact/signals";

/** One short confirmation at the foot of the screen, with an optional button: the way back, or the next place to go. A new one replaces the old one. */
const cur = signal<{ id: number; msg: string; act?: () => void; label: string } | null>(null);
let n = 0, t: ReturnType<typeof setTimeout> | undefined;
const leaveIn = (ms: number) => { clearTimeout(t); t = setTimeout(() => (cur.value = null), ms); };
export function toast(msg: string, act?: () => void, label = "Undo") { cur.value = { id: ++n, msg, act, label }; leaveIn(act ? 7000 : 3500); }

/** `dock`: the page has a bottom bar at every size. */
export function ToastHost({ dock }: { dock?: boolean }) {
  const c = cur.value;
  return (
    <div role="status" aria-live="polite" class={`fixed z-[70] inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+76px)] ${dock ? "" : "md:bottom-6"} flex justify-center pointer-events-none`}>
      {c && <div key={c.id} onPointerEnter={() => clearTimeout(t)} onPointerLeave={() => leaveIn(3000)} class="pointer-events-auto toast-in flex items-center gap-3 min-h-11 pl-4 pr-1.5 rounded-xl bg-rail text-rail-fg shadow-lift text-body font-medium">
        <span class="py-2 pr-2.5">{c.msg}</span>
        {c.act && <button onClick={() => { const f = c.act!; cur.value = null; f(); }} class="h-8 px-3 rounded-lg bg-rail-on font-semibold cursor-pointer hover:brightness-125 whitespace-nowrap">{c.label}</button>}
      </div>}
    </div>
  );
}
