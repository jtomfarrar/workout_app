import type { Settings } from "./model";
let context: AudioContext | undefined,
  lock: WakeLockSentinel | null = null;
export async function unlock(s: Pick<Settings, "sound">): Promise<boolean> {
  if (!s.sound) return false;
  try {
    if (!context || context.state === "closed") {
      const Audio = window.AudioContext ??
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Audio) return false;
      context = new Audio();
    }
    if (context.state !== "running") await context.resume();
    return context.state === "running";
  } catch {
    return false;
  }
}
// Initiate resume inside the tap, then wait for the context before scheduling
// the first tone. A blocked audio request must never hold up the workout.
export async function tapTone(s: Pick<Settings, "sound">, duration = 0.12) {
  if (!s.sound) return false;
  let timeout: number | undefined;
  try {
    const ready = await Promise.race([
      unlock(s),
      new Promise<boolean>(resolve => { timeout = window.setTimeout(() => resolve(false), 1500); }),
    ]);
    return ready && beep(s, duration);
  } finally {
    window.clearTimeout(timeout);
  }
}
export function speak(s: Pick<Settings, "speech">, message: string, onFailure?: () => void) {
  if (s.speech && "speechSynthesis" in window) {
    try {
      speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(message);
      utterance.lang = "en";
      if (onFailure) utterance.onerror = event => {
        if (event.error !== "canceled" && event.error !== "interrupted") onFailure();
      };
      speechSynthesis.speak(utterance);
      return;
    } catch {
      /* Optional capability. */
    }
  }
  if (s.speech) onFailure?.();
}
export function beep(s: Pick<Settings, "sound">, duration = 0.12): boolean {
  if (s.sound && context?.state === "running") {
    try {
      const oscillator = context.createOscillator(),
        gain = context.createGain();
      oscillator.connect(gain);
      gain.connect(context.destination);
      const start = context.currentTime, end = start + duration;
      oscillator.frequency.value = 523.25;
      // Bring the waveform to silence before stopping it to avoid a click.
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.07, start + 0.005);
      gain.gain.setValueAtTime(0.07, end - 0.015);
      gain.gain.linearRampToValueAtTime(0, end);
      oscillator.start(start);
      oscillator.stop(end);
      oscillator.onended = () => {
        gain.disconnect();
        oscillator.disconnect();
      };
      return true;
    } catch {
      /* Optional capability. */
    }
  }
  return false;
}
export async function wake(active: boolean) {
  try {
    if (!active) {
      await lock?.release();
      lock = null;
    } else if (
      document.visibilityState === "visible" &&
      (!lock || lock.released) &&
      "wakeLock" in navigator
    )
      lock = await navigator.wakeLock.request("screen");
  } catch {
    /* OS and browser may decline. */
  }
}
export async function offline(
  onUpdate: (registration: ServiceWorkerRegistration) => void,
) {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  const el = document.querySelector("#connection")!;
  try {
    const r = await navigator.serviceWorker.register("./sw.js", {
      scope: "./",
    });
    const update = () => {
      if (r.waiting && r.active) onUpdate(r);
    };
    r.addEventListener("updatefound", () =>
      r.installing?.addEventListener("statechange", update),
    );
    update();
    await navigator.serviceWorker.ready;
    const status = () => {
      el.textContent = navigator.onLine ? "Ready offline" : "Offline · ready";
    };
    status();
    window.addEventListener("online", status);
    window.addEventListener("offline", status);
  } catch {
    el.textContent = "Offline setup unavailable";
  }
}
