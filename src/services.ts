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
      context = new Audio({ latencyHint: "interactive" });
      context.onstatechange = () => {
        if (context?.state !== "running") scheduleCountdown(null);
      };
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
  return !!(s.sound && context?.state === "running" && tone(context, context.currentTime, duration));
}

function tone(audio: AudioContext, start: number, duration: number) {
  try {
    const oscillator = audio.createOscillator(), gain = audio.createGain();
    oscillator.connect(gain);
    gain.connect(audio.destination);
    const end = start + duration;
    oscillator.frequency.value = 523.25;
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
    return oscillator;
  } catch {
    /* Optional capability. */
  }
}

let countdownDeadline: number | null = null;
let countdownTones: { start: number; node: OscillatorNode }[] = [];

export function scheduleCountdown(deadline: number | null) {
  if (deadline === countdownDeadline) return;
  for (const { start, node } of countdownTones) {
    // Let a tone already sounding finish its envelope at the phase boundary.
    if (start > node.context.currentTime) node.stop();
  }
  countdownTones = [];
  countdownDeadline = null;
  const audio = context;
  if (deadline === null || audio?.state !== "running") return;
  const untilEnd = (deadline - Date.now()) / 1000;
  if (untilEnd < 0 || untilEnd > 8) return;

  // Map the display deadline to the audio frame heard at that instant.
  const stamp = audio.getOutputTimestamp?.();
  const outputNow = stamp?.performanceTime && stamp.contextTime !== undefined
    ? stamp.contextTime + (performance.now() - stamp.performanceTime) / 1000
    : audio.currentTime - (audio.baseLatency || 0) - (audio.outputLatency || 0);
  countdownDeadline = deadline;
  for (const seconds of [3, 2, 1, 0]) {
    const start = outputNow + untilEnd - seconds;
    if (start < audio.currentTime) continue;
    const node = tone(audio, start, seconds === 0 ? 0.55 : 0.09);
    if (node) countdownTones.push({ start, node });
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
