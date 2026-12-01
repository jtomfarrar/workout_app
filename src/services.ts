import type { Settings } from "./model";
let context: AudioContext | undefined,
  lock: WakeLockSentinel | null = null;
export function unlock(s: Settings) {
  try {
    if (s.sound) {
      context ??= new AudioContext();
      void context.resume().catch(() => {});
    }
  } catch {
    /* Visual timer is always available. */
  }
}
export function speak(s: Settings, message: string) {
  if (s.speech && "speechSynthesis" in window) {
    try {
      speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(message);
      utterance.lang = "en";
      speechSynthesis.speak(utterance);
    } catch {
      /* Optional capability. */
    }
  }
}
export function beep(s: Settings, duration = 0.12) {
  if (s.sound && context?.state === "running") {
    try {
      const oscillator = context.createOscillator(),
        gain = context.createGain();
      oscillator.connect(gain);
      gain.connect(context.destination);
      gain.gain.value = 0.07;
      oscillator.start();
      oscillator.stop(context.currentTime + duration);
      oscillator.onended = () => {
        gain.disconnect();
        oscillator.disconnect();
      };
    } catch {
      /* Optional capability. */
    }
  }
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
