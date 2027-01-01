import { signal } from "@preact/signals";

/** One short confirmation at the foot of the screen, with an optional way back. A new one replaces the old one. */
const cur = signal<{ id: number; msg: string; undo?: () => void } | null>(null);
let n = 0, t: ReturnType<typeof setTimeout> | undefined;
const leaveIn = (ms: number) => { clearTimeout(t); t = setTimeout(() => (cur.value = null), ms); };
export function toast(msg: string, undo?: () => void) { cur.value = { id: ++n, msg, undo }; leaveIn(undo ? 7000 : 3500); }

export function ToastHost() {
  const c = cur.value;
  return (
    <div role="status" aria-live="polite" class="fixed z-[70] inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+76px)] md:bottom-6 flex justify-center pointer-events-none">
      {c && <div key={c.id} onPointerEnter={() => clearTimeout(t)} onPointerLeave={() => leaveIn(3000)} class="pointer-events-auto toast-in flex items-center gap-3 min-h-11 pl-4 pr-1.5 rounded-xl bg-rail text-rail-fg shadow-lift text-[14px] font-medium">
        <span class="py-2 pr-2.5">{c.msg}</span>
        {c.undo && <button onClick={() => { c.undo!(); cur.value = null; }} class="h-8 px-3 rounded-lg bg-rail-on font-semibold cursor-pointer hover:brightness-125">Undo</button>}
      </div>}
    </div>
  );
}
