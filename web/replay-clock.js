// Keep the visitor's Play/Pause choice separate from temporary routing and tab visibility.
(() => {
  function create({ interval = 4200, onAdvance, getCount, timers = globalThis }) {
    let wantsPlay = true, suspended = false, destroyed = false, pending = null;
    const isRunning = () => !destroyed && wantsPlay && !suspended && getCount() > 1;
    function cancel() {
      if (pending === null) return;
      timers.clearTimeout(pending.id);
      pending = null;
    }
    function reconcile() {
      if (!isRunning()) { cancel(); return; }
      if (pending !== null) return;
      const tick = {};
      pending = tick;
      tick.id = timers.setTimeout(() => {
        if (pending !== tick) return;
        pending = null;
        if (!isRunning()) return;
        // Schedule from delivery, never from wall-clock time. A throttled tab won't skip turns.
        try { onAdvance(); } finally { reconcile(); }
      }, interval);
    }
    const api = {
      setRunning(value) { wantsPlay = Boolean(value); reconcile(); },
      setSuspended(value) { suspended = Boolean(value); reconcile(); },
      reset() { cancel(); reconcile(); },
      isRunning,
      wantsPlay: () => !destroyed && wantsPlay,
      destroy() { destroyed = true; cancel(); }
    };
    reconcile();
    return api;
  }
  globalThis.VecaidReplayClock = { create };
})();
