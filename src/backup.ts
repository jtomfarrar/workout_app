import {
  catalog,
  validatePrograms,
  type HomePrescription,
  type Entry,
  type Exercise,
  type Programs,
  type Session,
  type Settings,
  type State,
  type Step,
} from "./model";
import { day, validDays } from "./scheduler";
const fail = (): never => {
  throw Error(
    "Invalid or incompatible training backup. Existing records were preserved.",
  );
};
const assert = (v: unknown) => {
  if (!v) fail();
};
const num = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) && v >= 0;
const integer = (v: unknown) => num(v) && Number.isInteger(v);
const strings = (v: unknown) =>
  Array.isArray(v) && v.every((i) => typeof i === "string");
const unique = (v: unknown[]) => new Set(v).size === v.length;
function homePlan(plan: HomePrescription) {
  assert(plan && integer(plan.startingReps) && plan.startingReps > 0 &&
    Array.isArray(plan.targets) && plan.targets.length >= 1 && plan.targets.length <= 5 &&
    plan.targets.every(n => integer(n) && n > 0 && n <= 999) &&
    [0, 1].includes(plan.successes) && num(plan.weight) && ["lb", "kg"].includes(plan.unit) &&
    typeof plan.reason === "string");
}
function settings(s: Settings, lib: Map<string, Exercise>) {
  assert(s.automaticHome === undefined || typeof s.automaticHome === "boolean");
  for (const map of [s.homeRepCaps, s.homeProgress]) {
    if (map !== undefined) assert(map && typeof map === "object" && !Array.isArray(map) &&
      Object.keys(map).every(id => lib.get(id)?.type === "reps"));
  }
  for (const cap of Object.values(s.homeRepCaps ?? {})) assert(integer(cap) && cap >= 1 && cap <= 999);
  Object.values(s.homeProgress ?? {}).forEach(homePlan);
  assert(
    s &&
      validDays(s.days, s.days.length) &&
      s.days.length > 0 &&
      ["lb", "kg"].includes(s.unit) &&
      integer(s.minutes) &&
      s.minutes >= 5 &&
      s.minutes <= 240,
  );
  if (s.homeTargets !== undefined) {
    assert(s.homeTargets && typeof s.homeTargets === "object" && !Array.isArray(s.homeTargets));
    for (const entry of Object.values(s.homeTargets)) {
      assert(entry && typeof entry === "object" && !Array.isArray(entry));
      assert(entry.sets === undefined || (integer(entry.sets) && entry.sets >= 1 && entry.sets <= 5));
      assert(entry.reps === undefined || (integer(entry.reps) && entry.reps >= 1 && entry.reps <= 999));
    }
  }
  day(s.start);
  assert(
    strings(s.gear) &&
      strings(s.avoid) &&
      s.gear.includes("floor") &&
      s.gear.every((g) => ["floor", "bar", "step", "supports", "dumbbell"].includes(g)) &&
      Array.isArray(s.weights) &&
      s.gear.includes("dumbbell") === (s.weights.length > 0) &&
      unique(s.weights) &&
      s.weights.every(
        (n, i) => num(n) && n > 0 && (!i || n > s.weights[i - 1]),
      ),
  );
  assert(
    ["Beginner", "Returning", "Experienced"].includes(s.experience) &&
      [s.push, s.pull].every((x) => x === null || integer(x)) &&
      [s.speech, s.sound, s.reminders].every((x) => typeof x === "boolean"),
  );
}
function step(x: Step, lib: Map<string, Exercise>) {
  if (x.homePlan !== undefined) {
    homePlan(x.homePlan);
    assert(x.type === "reps" && x.set === 1 && !x.extra && x.homePlan.targets[0] === x.target);
  }
  assert(x.extra === undefined || typeof x.extra === "boolean");
  assert(
    x &&
      lib.has(x.exercise) &&
      lib.has(x.original) &&
      typeof x.name === "string" &&
      typeof x.reason === "string" &&
      ["reps", "seconds"].includes(x.type) &&
      ["lb", "kg"].includes(x.unit) &&
      ["bodyweight", "single", "pair"].includes(x.load) &&
      typeof x.eachSide === "boolean" &&
      [x.slot, x.set, x.sets, x.target].every(integer) &&
      x.set >= 1 &&
      x.set <= x.sets &&
      x.target >= 1 &&
      [x.weight, x.pace, x.rest, x.work].every(num),
  );
}
function session(h: Session, active: boolean, lib: Map<string, Exercise>) {
  assert(
    h &&
      typeof h.id === "string" &&
      h.id &&
      typeof h.title === "string" &&
      typeof h.notes === "string" &&
      typeof h.partial === "boolean",
  );
  assert(
    [h.started, h.since, h.pausedMs].every(num) &&
      [h.ended, h.deadline, h.paused].every((v) => v === null || num(v)) &&
      (h.index === null || integer(h.index)) &&
      (h.enrollment === null || typeof h.enrollment === "string"),
  );
  assert(
    Array.isArray(h.steps) &&
      h.steps.length &&
      Array.isArray(h.records) &&
      integer(h.cursor) &&
      h.cursor === h.records.length &&
      h.cursor <= h.steps.length &&
      num(h.cooldown),
  );
  assert(
    active
      ? ["warmup", "work", "rest", "cooldown"].includes(h.phase) &&
          h.ended === null
      : h.phase === "done" && num(h.ended),
  );
  if (active)
    assert(
      h.phase === "cooldown"
        ? h.cursor === h.steps.length
        : h.cursor < h.steps.length || h.phase === "rest",
    );
  if (h.pendingRepSeconds !== undefined)
    assert(active && h.phase === "rest" && integer(h.pendingRepSeconds) &&
      num(h.deadline) && h.steps[h.cursor]?.type === "reps");
  assert(h.automaticHome === undefined || (typeof h.automaticHome === "boolean" && h.enrollment === null && !h.kind));
  h.steps.forEach((x) => step(x, lib));
  if (h.kind !== undefined)
    assert(h.kind === "seven-minute" && h.enrollment === null && h.index === null &&
      (!active || (num(h.deadline) && (h.phase === "cooldown" || h.cursor < h.steps.length))) &&
      h.steps.every((x) => x.type === "seconds" && x.work > 0));
  h.records.forEach((r: Entry, i) => {
    step(r, lib);
    assert(
      (r.actual === null || integer(r.actual)) &&
        num(r.elapsed) &&
        (r.rir === null || (integer(r.rir) && r.rir <= 5)) &&
        typeof r.pain === "boolean" &&
        typeof r.skipped === "boolean" &&
        r.exercise === h.steps[i].exercise,
    );
  });
}
export function backup(s: State, lib: Map<string, Exercise>, p: Programs) {
  return JSON.stringify(
    {
      format: "home-strength",
      version: 1,
      state: { ...s, installed: { programs: p, exercises: [...lib.values()] } },
    },
    null,
    2,
  );
}
export function restore(raw: string): State {
  try {
    const b = JSON.parse(raw);
    assert(b.format === "home-strength" && b.version === 1);
    const s = b.state as State;
    assert(s.installed && integer(s.revision) && num(s.lastBackup));
    const lib = catalog(s.installed!.exercises);
    validatePrograms(s.installed!.programs, lib);
    if (s.settings !== null) settings(s.settings, lib);
    assert(
      Array.isArray(s.enrollments) &&
        Array.isArray(s.history) &&
        unique(s.history.map((h) => h.id)) &&
        unique(s.enrollments.map((e) => e.id)),
    );
    assert(
      s.settings || (!s.enrollments.length && !s.active && !s.history.length),
    );
    assert(s.current === null || s.enrollments.some((e) => e.id === s.current));
    for (const e of s.enrollments) {
      day(e.start);
      assert(
        typeof e.id === "string" &&
          e.id &&
          validDays(e.days, e.frequency) &&
          integer(e.weeks) &&
          e.weeks >= 1 &&
          e.weeks <= 260 &&
          Array.isArray(e.slots) &&
          e.slots.length === e.weeks * e.frequency,
      );
      e.slots.forEach((x, i) => {
        day(x.date);
        day(x.original);
        assert(
          (!i || x.date > e.slots[i - 1].date) &&
            x.index === i &&
            x.template === ["A", "B", "C"][i % 3] &&
            (x.session === undefined ||
              s.history.some(
                (h) =>
                  h.id === x.session && h.enrollment === e.id && h.index === i,
              )),
        );
      });
    }
    const sessions = [...s.history, ...(s.active ? [s.active] : [])];
    assert(unique(sessions.map((h) => h.id)));
    sessions.forEach((h) => {
      session(h, h === s.active, lib);
      const slot = s.enrollments.find((e) => e.id === h.enrollment)?.slots[
        h.index ?? -1
      ];
      assert(
        h.enrollment === null
          ? h.index === null
          : slot && (h === s.active ? !slot.session : slot.session === h.id),
      );
    });
    return s;
  } catch {
    return fail();
  }
}
export function csv(state: State) {
  const columns = [
    "date",
    "workout_id",
    "program_id",
    "program_week",
    "exercise_id",
    "exercise_name",
    "set_number",
    "target_repetitions",
    "actual_repetitions",
    "weight",
    "weight_unit",
    "load_mode",
    "target_duration_seconds",
    "actual_duration_seconds",
    "elapsed_set_seconds",
    "rir",
    "completion_status",
    "notes",
  ];
  const rows: unknown[][] = [columns];
  for (const h of state.history)
    for (const r of h.records) {
      const e = state.enrollments.find((e) => e.id === h.enrollment);
      rows.push([
        new Date(h.started).toISOString(),
        h.id,
        h.enrollment,
        e ? 1 + Math.floor(h.index! / e.frequency) : "",
        r.exercise,
        r.name,
        r.set,
        r.type === "reps" ? r.target : "",
        r.type === "reps" ? r.actual : "",
        r.weight,
        r.unit,
        r.load,
        r.type === "seconds" ? r.target : "",
        r.type === "seconds" ? r.actual : "",
        r.elapsed,
        r.rir,
        r.skipped ? "skipped" : "completed",
        h.notes,
      ]);
    }
  return rows
    .map((row) =>
      row
        .map((cell) => {
          let value = String(cell ?? "");
          if (/^[\s]*[=+@-]/.test(value)) value = "'" + value;
          return '"' + value.replaceAll('"', '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
}
export function download(content: string, type: string, file: string) {
  const url = URL.createObjectURL(new Blob([content], { type })),
    a = document.createElement("a");
  a.href = url;
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
