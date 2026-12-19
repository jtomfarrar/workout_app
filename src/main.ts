import "./style.css";
import { updateHomePreferences } from "./home-progression";
import {
  catalog,
  validatePrograms,
  installedCatalog,
  updateSessionNames,
  upgradePrograms,
  defaults,
  dateKey,
  type State,
  type Programs,
  type Exercise,
  type Template,
} from "./model";
import { openDatabase, read, write } from "./database";
import { btn, esc, libraryView, settingsForm, settingsFrom } from "./ui";
import { clock } from "./ui";
import {
  current,
  nextSlot,
  todayView,
  enrollmentForm,
  formEnrollment,
  planView,
  previewView,
  player,
  label,
} from "./views";
import { draft, playerAlternatives, type Override } from "./training";
import {
  start,
  record,
  addSet,
  beginWork,
  beginRepRest,
  togglePause,
  adjustRest,
  finish,
  previous,
  remaining,
  elapsed,
} from "./engine";
import { day, addDays, reschedule, changeDays } from "./scheduler";
import { historyView, summary } from "./history";
import { backup, csv, download, restore } from "./backup";
import { beep, scheduleCountdown, speak, tapTone, unlock, wake, offline } from "./services";
import { advanceCircuit, circuitAnnouncement, circuitDuration, startCircuit } from "./circuit";
import { circuitPreview, circuitPlayer } from "./circuit-view";

const root = document.querySelector<HTMLElement>("#app")!,
  nav = document.querySelector("nav")!;
const notice = document.querySelector<HTMLElement>("#message")!;
const endDialog = document.querySelector<HTMLDialogElement>("#end-workout")!;
let db: IDBDatabase,
  state: State,
  library: Map<string, Exercise>,
  bundledLibrary: Map<string, Exercise>,
  bundledPrograms: Programs,
  programs: Programs;
let page = "Today",
  busy = false;
let mode: "home" | "scheduled" = "home",
  overrides: Record<number, Override> = {},
  offset = dateKey(),
  selected = offset,
  monthly = false,
  trend = "",
  lastTimerTick = "";
let viewEnrollment = "";
let lastSideCue = "";
function template(): Template | "home" {
  if (mode === "home") return "home";
  const slot = nextSlot(current(state));
  if (!slot) throw Error("No scheduled workout is available.");
  return slot.template;
}
function syncPreview() {
  const form = document.querySelector<HTMLFormElement>("#enroll"),
    line = document.querySelector("#schedule-preview");
  if (!form || !line) return;
  try {
    const e = formEnrollment(new FormData(form));
    line.textContent =
      e.slots.length +
      " workouts · " +
      e.slots[0].date +
      " to " +
      e.slots.at(-1)!.date;
  } catch (error) {
    line.textContent = (error as Error).message;
  }
}
function backupPanel() {
  return `<section><h2>Local data</h2><div class="actions">${btn("backup", "Download JSON backup")}${btn("csv", "Export sets as CSV")}</div>
    <form id="import"><label>Restore full backup<input type="file" name="file" accept=".json,application/json" required></label><button>Restore backup</button></form></section>`;
}
const pages = ["Today", "Plan", "Library", "History", "Settings"];
// Keep edits in the pending form when a rest control redraws the player.
let pendingForm: { session: string; cursor: number; form: HTMLFormElement } | undefined;
function render() {
  const active = state.active;
  if (!active || active.pendingRepSeconds === undefined ||
      active.id !== pendingForm?.session || active.cursor !== pendingForm.cursor)
    pendingForm = undefined;
  nav.innerHTML = pages
    .map((p) =>
      btn("page:" + p, p).replace(
        "<button",
        `<button ${page === p ? 'aria-current="page"' : ""}`,
      ),
    )
    .join("");
  if (page === "Library") root.innerHTML = libraryView(library);
  else if (page === "Settings")
    root.innerHTML =
      settingsForm(state.settings!, library, programs.bodyweight, !!state.active) +
      backupPanel();
  else if (page === "Today")
    root.innerHTML = todayView(state, programs, library);
  else if (page === "Enroll") {
    root.innerHTML = enrollmentForm(state.settings!);
    syncPreview();
  } else if (page === "Plan")
    root.innerHTML = planView(
      state,
      offset,
      monthly,
      selected,
      programs,
      library,
      viewEnrollment,
    );
  else if (page === "Circuit")
    root.innerHTML = circuitPreview(library, state.settings!, programs);
  else if (page === "Preview") {
    root.innerHTML = previewView(
      template(),
      state,
      programs,
      library,
      overrides,
    );
    const photos = root.querySelector<HTMLDetailsElement>("#arnold-photos");
    photos?.addEventListener("toggle", () => {
      const frame = photos.querySelector("iframe");
      if (photos.open && frame?.dataset.src && !frame.hasAttribute("src"))
        frame.src = frame.dataset.src;
    });
  } else if (page === "Player" && state.active) {
    root.innerHTML = state.active.kind === "seven-minute" ? circuitPlayer(state.active, library)
      : player(state.active, library, state.settings!, programs);
    const form = root.querySelector<HTMLFormElement>("#record");
    if (form && state.active.pendingRepSeconds !== undefined && state.active.enrollment === null) {
      if (pendingForm) form.replaceWith(pendingForm.form);
      else pendingForm = {session: state.active.id, cursor: state.active.cursor, form};
    }
  } else if (page === "Summary" && state.history.length)
    root.innerHTML =
      "<h1>Workout summary</h1>" +
      summary(state.history.at(-1)!) +
      btn("page:Today", "Back to Today", true);
  else root.innerHTML = historyView(state, trend);
  schedulePlayerTick();
}
async function eventTask(run: () => Promise<void>) {
  if (busy) return;
  busy = true;
  notice.textContent = "";
  try {
    await run();
  } catch (error) {
    notice.textContent = error instanceof Error ? error.message : String(error);
  } finally {
    busy = false;
  }
}
async function save(change: (s: State) => void) {
  const next = structuredClone(state);
  change(next);
  state = await write(db, next);
}
root.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.target as HTMLFormElement,
    f = new FormData(form);
  void eventTask(async () => {
    if (form.id === "settings") {
      const settings = state.active && state.settings
        ? {...state.settings, speech:f.has("speech"), sound:f.has("sound"), reminders:f.has("reminders")}
        : settingsFrom(f, programs.bodyweight);
      await save((s) => {
        if (!s.active && s.settings) updateHomePreferences(s.settings, settings);
        s.settings = settings;
      });
      page = "Today";
      void navigator.storage?.persist?.().catch(() => {});
    } else if (form.id === "enroll") {
      if (state.active)
        throw Error(
          "Finish the active workout before starting a new enrollment.",
        );
      const e = formEnrollment(f);
      if (
        !f.has("adjacent") &&
        e.slots.some(
          (x, i) => i > 0 && x.date === addDays(e.slots[i - 1].date, 1),
        )
      )
        throw Error("Confirm consecutive training days or change weekdays.");
      if (
        current(state) &&
        !confirm(
          "Make this your active enrollment? Your earlier program and workout history will be kept.",
        )
      )
        return;
      await save((s) => {
        s.enrollments.push(e);
        s.current = e.id;
      });
      page = "Today";
      viewEnrollment = e.id;
      offset = selected = e.slots[0].date;
    } else if (form.id === "move" || form.id === "days") {
      if (state.active)
        throw Error("Finish the active workout before editing the schedule.");
      await save((s) => {
        const e = current(s)!;
        if (form.id === "move") {
          const date = String(f.get("date"));
          reschedule(e, Number(f.get("index")), date, f.has("adjacent"));
          offset = selected = date;
        } else {
          const days = f.getAll("days").map(Number);
          if (
            !f.has("adjacent") &&
            days.some((d) => days.includes((d + 1) % 7))
          )
            throw Error(
              "Confirm consecutive training days or change weekdays.",
            );
          changeDays(e, days, dateKey());
        }
      });
    } else if (form.id === "circuit") {
      if (state.active) throw Error("Resume the current workout first.");
      const settings = state.settings!;
      const session = startCircuit(library, settings, Number(f.get("rounds")),
        f.getAll("station").map(String), f.has("warmup") ? programs.warmup : 0,
        f.has("cooldown") ? programs.cooldown : 0);
      void tapTone(settings);
      speak(settings, circuitAnnouncement(session));
      await save(s => { s.active = session; });
      page = "Player";
      void wake(true);
    } else if (form.className === "override") {
      const slot = Number(form.dataset.slot),
        t = template(),
        old = draft(
          t,
          programs,
          library,
          state.settings!,
          state.history,
          overrides,
        ).steps.find((x) => x.slot === slot)!;
      const exercise = String(f.get("exercise")),
        sets = Number(f.get("sets"));
      overrides = {
        ...overrides,
        [slot]:
          exercise !== old.exercise
            ? { exercise, sets: state.settings?.automaticHome && t === "home" && sets === old.sets ? undefined : sets }
            : {
                exercise,
                sets,
                target: f.get("target") ? Number(f.get("target")) : undefined,
                weight: Number(f.get("weight")),
              },
      };
    } else if (form.id === "record") {
      const pain = f.has("pain");
      const automatic = form.dataset.attemptedDeadline === String(state.active?.deadline);
      const endRest = (event as SubmitEvent).submitter?.getAttribute("name") === "end";
      const typed = Number(f.get("actual"));
      // Standalone workouts treat the rep entry as optional and fall back to the target.
      const optional = state.active?.enrollment === null &&
        (String(f.get("actual") ?? "").trim() === "" || !Number.isInteger(typed) || typed < 0);
      await save((s) => {
        const a = s.active!;
        record(a, Number(form.dataset.cursor), {
          actual: optional ? a.steps[Number(form.dataset.cursor)].target : typed,
          weight: Number(f.get("weight")),
          rir: f.get("rir") ? Number(f.get("rir")) : null,
          pain,
          skipped: false,
        });
        if (endRest) beginWork(a);
      });
      if (pain)
        notice.textContent =
          "Stop this exercise. Substitute or end the session and review the discomfort before continuing.";
      announce(!automatic);
    } else if (form.id === "finish") {
      await end(String(f.get("notes") ?? ""));
    } else if (form.id === "sub") {
      const a = state.active!,
        old = a.steps[a.cursor],
        exercise = String(f.get("exercise"));
      if (
        !playerAlternatives(a, library, state.settings!).some(
          (x) => x.id === exercise,
        )
      )
        throw Error("Choose an available alternative.");
      const t = a.enrollment
        ? current(state)!.slots[a.index!].template
        : "home";
      const prescribedSets = a.steps.filter(step => step.slot === old.slot && !step.extra).length;
      const replacements = draft(
        t,
        programs,
        library,
        state.settings!,
        state.history,
        { [old.slot]: { exercise, sets: Math.min(prescribedSets, 5) } },
      ).steps.filter((x) => x.slot === old.slot);
      await save((s) => {
        const a = s.active!;
        for (let i = a.cursor; i < a.steps.length; i++) {
          const step = a.steps[i];
          if (step.slot !== old.slot) continue;
          const replacement = replacements[Math.min(step.set, replacements.length) - 1];
          a.steps[i] = { ...replacement, set: step.set, sets: step.sets, extra: step.extra,
            homePlan: step.set === 1 && !step.extra ? replacement.homePlan : undefined };
        }
        a.phase = "rest";
        beginWork(a);
      });
      announce();
    } else if (form.id === "import") {
      const file = f.get("file");
      if (!(file instanceof File) || !file.size)
        throw Error("Choose a backup file.");
      const imported = restore(await file.text());
      if (
        !confirm(
          "Replace all local training data, including any current workout, with this backup?",
        )
      )
        return;
      imported.settings ??= defaults();
      imported.revision = state.revision;
      state = await write(db, imported);
      applyInstalled();
      page = "Today";
      void wake(false);
    }
    render();
  });
});
document.addEventListener("click", (event) => {
  const action = (event.target as Element).closest<HTMLElement>("[data-act]")
    ?.dataset.act;
  if (!action) return;
  if (action === "test-tone" || action === "test-voice") {
    const status = document.querySelector<HTMLElement>("#audio-test")!;
    const hint = "If silent, turn off Silent Mode and raise the media volume.";
    if (action === "test-tone") {
      status.textContent = "Listen for a beep. " + hint;
      void tapTone({sound:true}, 0.55).then(played => {
        if (!played && status.textContent?.startsWith("Listen for a beep"))
          status.textContent = "The browser could not start the beep. Tap Test beep to retry.";
      });
    } else {
      status.textContent = "Listen for the voice sample. " + hint;
      speak({speech:true}, "Workout voice is ready.", () => {
        if (status.textContent?.startsWith("Listen for the voice"))
          status.textContent = "The browser could not play the voice sample. Tap Test voice to retry.";
      });
    }
    return;
  }
  void eventTask(async () => {
    if (action.startsWith("page:")) {
      page = action.slice(5);
      window.scrollTo(0, 0);
    } else if (action === "enroll") page = "Enroll";
    else if (action === "preview:circuit") page = "Circuit";
    else if (action.startsWith("preview:")) {
      mode = action === "preview:home" ? "home" : "scheduled";
      overrides = {};
      page = "Preview";
    } else if (action === "start") {
      if (state.active) throw Error("Resume the current workout first.");
      const settings = state.settings!,
        t = template(),
        scheduled = mode === "scheduled",
        e = current(state);
      const d = draft(t, programs, library, settings, state.history, overrides);
      void tapTone(settings);
      speak(settings, "Starting workout. Begin your warm-up.");
      await save((s) => {
        s.active = start(
          label(t, programs),
          d.steps,
          programs.warmup,
          programs.cooldown,
          scheduled ? e!.id : null,
          scheduled ? nextSlot(e)!.index : null,
        );
        if (!scheduled && settings.automaticHome) s.active.automaticHome = true;
      });
      page = "Player";
      void wake(true);
    } else if (action === "resume") {
      page = "Player";
      void tapTone(state.settings!);
      announce(false);
      void wake(true);
    } else if (action === "end") {
      endDialog.returnValue = "back";
      endDialog.showModal();
      schedulePlayerTick();
      try {
        await new Promise<void>(resolve => endDialog.addEventListener("close", () => resolve(), {once: true}));
        if (endDialog.returnValue === "discard") {
          await save(s => { s.active = null; });
          page = "Today";
          void wake(false);
        } else if (endDialog.returnValue === "keep") {
          await end("");
        } else return;
      } finally {
        schedulePlayerTick();
      }
    } else if (
      ["work", "rep-rest", "pause", "more", "less", "previous", "skip", "extra"].includes(action) &&
      state.active
    ) {
      if (
        action === "previous" &&
        !confirm("Reopen the previous set and replace its recorded result?")
      )
        return;
      if (action !== "pause" || state.active.paused !== null) void unlock(state.settings!);
      await save((s) => {
        const a = s.active!;
        if (action === "work") beginWork(a);
        if (action === "rep-rest") beginRepRest(a);
        if (action === "pause") togglePause(a);
        if (action === "more" || action === "less")
          adjustRest(a, action === "more" ? 15 : -15);
        if (action === "previous") previous(a);
        if (action === "extra") addSet(a);
        if (action === "skip")
          record(a, a.cursor, {
            actual: null,
            weight: a.steps[a.cursor].weight,
            rir: null,
            pain: false,
            skipped: true,
          });
      });
      announce();
    } else if (action.startsWith("cal:")) {
      if (action === "cal:mode") monthly = !monthly;
      else if (action === "cal:today") selected = offset = dateKey();
      else {
        const delta = action === "cal:prev" ? -1 : 1;
        if (monthly) {
          const d = day(offset.slice(0, 8) + "01");
          d.setMonth(d.getMonth() + delta);
          offset = dateKey(d);
        } else offset = addDays(offset, 7);
        selected = offset;
      }
    } else if (action.startsWith("date:")) offset = selected = action.slice(5);
    else if (action === "backup") {
      const lastBackup = Date.now();
      download(
        backup({ ...state, lastBackup }, library, programs),
        "application/json",
        "home-strength-" + dateKey() + ".json",
      );
      await save((s) => {
        s.lastBackup = lastBackup;
      });
    } else if (action === "csv")
      download(csv(state), "text/csv;charset=utf-8", "home-strength-sets.csv");
    render();
  });
});
async function end(notes: string) {
  await save((s) => finish(s, notes));
  page = "Summary";
  void wake(false);
  speak(state.settings!, "Workout complete");
  beep(state.settings!);
}
function announce(withBeep = true) {
  const a = state.active;
  if (!a || a.paused !== null) return;
  const step = a.steps[a.cursor];
  const text =
    a.kind === "seven-minute" ? circuitAnnouncement(a) : a.phase === "work"
      ? (step.exercise === "dip" ? "Dips" : step.name) +
        ", set " + step.set + ". " + step.target + " " + step.type + "."
      : a.phase === "rest"
        ? "Rest for " + remaining(a) + " seconds." + (a.pendingRepSeconds === undefined ? "" :
          a.enrollment === null ? " Adjust reps if needed." : " Confirm your reps.")
        : a.phase;
  speak(state.settings!, text);
  if (withBeep) beep(state.settings!);
}
document.addEventListener("input", (event) => {
  if ((event.target as Element).closest("#enroll")) syncPreview();
});
document.addEventListener("change", (event) => {
  const el = event.target as HTMLSelectElement;
  if (el.form?.id === "circuit") {
    const f = new FormData(el.form);
    const duration = circuitDuration(Number(f.get("rounds"))) +
      (f.has("warmup") ? programs.warmup : 0) + (f.has("cooldown") ? programs.cooldown : 0);
    el.form.querySelector("output")!.textContent = clock(duration);
    if (el.name === "station")
      el.closest("li")!.querySelector("small")!.textContent = library.get(el.value)!.instructions;
  }
  if (el.id === "trend") {
    trend = el.value;
    render();
  }
  if (el.id === "view-enrollment") {
    viewEnrollment = el.value;
    offset = selected = state.enrollments.find((e) => e.id === viewEnrollment)!
      .slots[0].date;
    render();
  }
});
let playerTimeout: number | undefined;
function schedulePlayerTick() {
  window.clearTimeout(playerTimeout);
  const a = page === "Player" ? state.active : null;
  const running = a && a.paused === null && !endDialog.open;
  scheduleCountdown(running && state.settings?.sound && !document.hidden ? a.deadline : null);
  if (!running || (document.hidden && a.kind === "seven-minute")) return;
  const ms = (a.deadline ?? 0) - Date.now();
  // Update on the displayed second's boundary, even after a late callback.
  playerTimeout = window.setTimeout(() => {
    tick();
    schedulePlayerTick();
  }, ms > 0 ? ms % 1000 || 1000 : 250);
}

function tick() {
  const a = state?.active;
  if (!a || busy || page !== "Player" || a.paused !== null) return;
  if (a.kind === "seven-minute" && document.hidden) return;
  const seconds = remaining(a),
    timer = document.querySelector("#count"),
    time = document.querySelector("#elapsed");
  if (time) time.textContent = clock(elapsed(a));
  if (!timer) return;
  timer.textContent = clock(seconds);
  // Rest confirmation advances the cursor without starting a new timer.
  // The pause-adjusted start identifies that same interval across redraws.
  const key = [a.id, a.phase, a.since - a.pausedMs, seconds].join("/");
  const newTick = key !== lastTimerTick;
  lastTimerTick = key;
  if (a.kind === "seven-minute") {
    const step = a.steps[a.cursor], sideKey = a.id + "/" + a.cursor;
    if (a.phase === "work" && step.eachSide && seconds <= step.target && seconds > 0 && lastSideCue !== sideKey) {
      lastSideCue = sideKey;
      root.querySelector("#timer-label")!.textContent = "Second side";
      speak(state.settings!, "Switch sides.");
      beep(state.settings!, 0.35);
    }
    if (seconds === 0) void eventTask(async () => {
      await save(s => advanceCircuit(s));
      if (state.active) announce(false);
      else {
        page = "Summary";
        void wake(false);
        speak(state.settings!, "Workout complete.");
      }
      render();
    });
    return;
  }
  if (a.phase === "rest" && seconds === 0 && a.enrollment === null && a.pendingRepSeconds !== undefined) {
    const form = root.querySelector<HTMLFormElement>("#record");
    if (!form || form.dataset.attemptedDeadline === String(a.deadline)) return;
    form.dataset.attemptedDeadline = String(a.deadline);
    // Use the same form values and atomic save as End rest; blank entries save the target.
    form.requestSubmit();
    return;
  }
  if (seconds === 0 && a.phase === "work" && a.steps[a.cursor].type === "reps") {
    void eventTask(async () => {
      await save(s => beginRepRest(s.active!));
      announce(false);
      render();
    });
    return;
  }
  if (a.phase === "rest" && seconds === 0 && a.pendingRepSeconds === undefined) {
    void eventTask(async () => {
      await save((s) => beginWork(s.active!));
      announce(false);
      render();
    });
    return;
  }
  if ((seconds === 0 || seconds === 10) && newTick) {
    const message =
      seconds === 10
        ? "Ten seconds remaining"
        : a.phase === "work"
          ? "Time reached. Finish your set and confirm."
          : a.pendingRepSeconds !== undefined ? "Rest finished. Confirm your reps to continue." : "Time reached";
    speak(state.settings!, message);
    if (seconds === 0) {
      const el = document.querySelector("#timer-label");
      if (el) el.textContent = message;
    }
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && page === "Player" && state?.active) {
    if (state.active.paused === null) void unlock(state.settings!);
    void wake(true);
    tick();
  }
  if (state) schedulePlayerTick();
});
window.addEventListener("pagehide", () => scheduleCountdown(null));
function applyInstalled() {
  updateSessionNames(state, bundledLibrary);
  library = bundledLibrary;
  programs = bundledPrograms;
  if (state.installed) {
    library = installedCatalog(bundledLibrary, state.installed.exercises);
    programs = validatePrograms(upgradePrograms(state.installed.programs, bundledPrograms), library);
  }
}
async function init() {
  const json = async (file: string) => {
    const response = await fetch("./data/" + file + ".json");
    if (!response.ok) throw Error("Unable to load " + file + ".");
    return response.json();
  };
  bundledLibrary = library = catalog(await json("exercises"));
  bundledPrograms = programs = validatePrograms(await json("programs"), library);
  db = await openDatabase();
  state = await read(db);
  if (!state.settings) state = await write(db, { ...state, settings: defaults() });
  applyInstalled();
  render();
  void offline(() => {
    const banner = document.querySelector<HTMLElement>("#update")!;
    banner.textContent = "Update ready. Close all training tabs after your workout and reopen to apply.";
    banner.hidden = false;
  });
}
init().catch((error) => {
  root.textContent = "Unable to open your training log. " + error.message + " ";
  const retry = document.createElement("button");
  retry.textContent = "Retry";
  retry.onclick = () => location.reload();
  root.append(retry);
});
