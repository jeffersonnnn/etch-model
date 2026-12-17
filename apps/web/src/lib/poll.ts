/** Calls `fn` again and again. It stops in a hidden tab, waits longer after an error, and never overlaps. */
export function poll(fn: () => Promise<unknown>, everyMs: number): { stop(): void; now(): void } {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let on = true, busy = false, again = false, errors = 0;
  const run = async () => {
    clearTimeout(timer);
    if (!on) return;
    if (busy) return void (again = true);
    if (typeof document !== "undefined" && document.hidden) return;
    busy = true;
    try { await fn(); errors = 0; } catch { errors++; }
    busy = false;
    if (!on) return;
    if (again) { again = false; return void run(); }
    timer = setTimeout(run, Math.min(everyMs * 2 ** Math.min(errors, 4), 120_000));
  };
  const seen = () => void (document.hidden || run());
  if (typeof document !== "undefined") document.addEventListener("visibilitychange", seen);
  void run();
  return { stop() { on = false; clearTimeout(timer); if (typeof document !== "undefined") document.removeEventListener("visibilitychange", seen); }, now: () => void run() };
}
