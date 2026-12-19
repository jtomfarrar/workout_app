export const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export type Unit = "lb" | "kg";
export interface HomePrescription {
  startingReps: number;
  targets: number[];
  successes: 0 | 1;
  weight: number;
  unit: Unit;
  reason: string;
}
export const homeCaps = (settings: Settings): Record<string, number> =>
  settings.homeRepCaps ?? { situp: 25 };
export interface Settings {
  automaticHome?: boolean;
  homeRepCaps?: Record<string, number>;
  homeProgress?: Record<string, HomePrescription>;
  homeTargets?: Record<string, { sets?: number; reps?: number }>;
  days: number[];
  minutes: number;
  unit: Unit;
  weights: number[];
  gear: string[];
  experience: string;
  pull: number | null;
  push: number | null;
  avoid: string[];
  speech: boolean;
  sound: boolean;
  reminders: boolean;
  start: string;
}
export function dateKey(d = new Date()) {
  return [
    String(d.getFullYear()).padStart(4, "0"),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function defaults(): Settings {
  return {
    days: [1, 3, 5],
    minutes: 30,
    unit: "lb",
    weights: [],
    gear: ["floor", "bar", "step"],
    experience: "Beginner",
    pull: null,
    push: null,
    avoid: [],
    speech: true,
    sound: true,
    reminders: true,
    start: dateKey(),
  };
}
export interface Exercise {
  id: string;
  name: string;
  pattern: string;
  equipment: string;
  load: "bodyweight" | "single" | "pair";
  type: "reps" | "seconds";
  range: [number, number];
  secondsPerRep: number;
  rest: number;
  eachSide: boolean;
  difficulty: number;
  instructions: string;
  alternative: string;
}
export type Template = "A" | "B" | "C";
export type ArnoldLevel = "Beginner" | "Returning" | "Advanced";
export function arnoldLevel(experience: string): ArnoldLevel {
  if (experience === "Experienced" || experience === "Advanced") return "Advanced";
  return experience === "Returning" ? "Returning" : "Beginner";
}

export interface Programs {
  pairs?: Partial<Record<Template, number[]>>;
  version: number;
  setPace: number;
  warmup: number;
  cooldown: number;
  transition: number;
  adjustment: number;
  foundation: Record<Template, string[]>;
  bodyweight: {
    name: string;
    exercises: string[];
    setReps?: Record<string, Record<ArnoldLevel, number[]>>;
    // Legacy backups stored whole-exercise targets.
    repTotals?: Record<string, { beginner: number; advanced: number }>;
    repTargets?: { default: number } & Record<string, number>;
    pace?: number;
    rest: number;
    maxSets: number;
  };
}
export interface Slot {
  index: number;
  template: Template;
  date: string;
  original: string;
  session?: string;
}
export interface Enrollment {
  id: string;
  start: string;
  weeks: number;
  frequency: number;
  days: number[];
  slots: Slot[];
}
export interface Step {
  // Only the opening set of a qualifying exercise carries its original prescription.
  homePlan?: HomePrescription;
  extra?: boolean;
  slot: number;
  original: string;
  exercise: string;
  name: string;
  set: number;
  sets: number;
  target: number;
  type: Exercise["type"];
  weight: number;
  load: Exercise["load"];
  unit: Unit;
  eachSide: boolean;
  pace: number;
  rest: number;
  work: number;
  reason: string;
}
export interface Entry extends Step {
  actual: number | null;
  elapsed: number;
  rir: number | null;
  pain: boolean;
  skipped: boolean;
}
export interface Session {
  automaticHome?: boolean;
  kind?: "seven-minute";
  id: string;
  title: string;
  enrollment: string | null;
  index: number | null;
  started: number;
  ended: number | null;
  phase: "warmup" | "work" | "rest" | "cooldown" | "done";
  since: number;
  deadline: number | null;
  paused: number | null;
  pausedMs: number;
  cursor: number;
  /** Elapsed work time for the rep set awaiting confirmation during rest. */
  pendingRepSeconds?: number;
  steps: Step[];
  records: Entry[];
  cooldown: number;
  notes: string;
  partial: boolean;
}
export interface State {
  installed?: { exercises: Exercise[]; programs: Programs };
  revision: number;
  settings: Settings | null;
  enrollments: Enrollment[];
  current: string | null;
  active: Session | null;
  history: Session[];
  lastBackup: number;
}
export const empty = (): State => ({
  revision: 0,
  settings: null,
  enrollments: [],
  current: null,
  active: null,
  history: [],
  lastBackup: 0,
});
export function catalog(raw: Exercise[]) {
  if (!Array.isArray(raw) || !raw.length)
    throw Error("The exercise library is empty.");
  const map = new Map<string, Exercise>();
  for (const e of raw) {
    if (
      !e ||
      typeof e.id !== "string" ||
      !/^[a-z][a-z0-9-]*$/.test(e.id) ||
      map.has(e.id) ||
      ![e.name, e.instructions, e.pattern, e.alternative].every(
        (s) => typeof s === "string" && s.length > 0,
      ) ||
      !["floor", "bar", "dumbbell", "supports", "step"].includes(e.equipment) ||
      !["single", "pair", "bodyweight"].includes(e.load) ||
      !["reps", "seconds"].includes(e.type) ||
      !Array.isArray(e.range) ||
      e.range.length !== 2 ||
      !e.range.every((n) => Number.isInteger(n) && n > 0) ||
      e.range[1] < e.range[0] ||
      ![e.rest, e.secondsPerRep, e.difficulty].every(
        (n) => Number.isFinite(n) && n > 0,
      ) ||
      typeof e.eachSide !== "boolean"
    ) {
      throw Error("An exercise definition is invalid. Reload to retry.");
    }
    map.set(e.id, e);
  }
  if (raw.some((e) => !map.has(e.alternative)))
    throw Error("An exercise alternative is missing.");
  return map;
}
// Older backups and in-progress workouts carry snapshots of these bundled names.
function updatedExerciseName(id: string, name: string, bundled: Map<string, Exercise>) {
  if ((id === "chin" && ["Chin-Up (Bodyweight)", "Pull-ups"].includes(name)) ||
      (id === "pullup" && ["Pull-Up", "Pull-ups (overhand grip)"].includes(name))) {
    return bundled.get(id)?.name ?? name;
  }
  return name;
}

export function updateSessionNames(state: State, bundled: Map<string, Exercise>) {
  const sessions = state.active ? [...state.history, state.active] : state.history;
  for (const session of sessions) {
    for (const step of [...session.steps, ...session.records]) {
      step.name = updatedExerciseName(step.exercise, step.name, bundled);
    }
  }
}

export function installedCatalog(bundled: Map<string, Exercise>, installed: Exercise[]) {
  const merged = new Map(bundled);
  for (const exercise of installed) {
    const current = bundled.get(exercise.id);
    // Earlier bundled strength movements used a 75-second default.
    merged.set(exercise.id, {
      ...exercise,
      name: updatedExerciseName(exercise.id, exercise.name, bundled),
      rest: current && exercise.rest === 75 ? current.rest : exercise.rest,
    });
  }
  return catalog([...merged.values()]);
}

const maxHomeSets = 5;
export function validatePrograms(p: Programs, library: Map<string, Exercise>) {
  const targets = p.bodyweight.repTargets;
  if (targets !== undefined && (!targets || !Number.isInteger(targets.default) || targets.default < 1 ||
      Object.values(targets).some(n => !Number.isInteger(n) || n < targets.default)))
    throw Error("Invalid standalone rep targets.");
  const totals = p.bodyweight.repTotals;
  if (totals !== undefined && (!totals || typeof totals !== "object" || Array.isArray(totals) ||
      Object.values(totals).some(t => !t || !Number.isInteger(t.beginner) || t.beginner < 1 ||
        !Number.isInteger(t.advanced) || t.advanced < t.beginner)))
    throw Error("Invalid standalone rep totals.");
  const presets = p.bodyweight.setReps;
  if (presets !== undefined && (!presets || typeof presets !== "object" || Array.isArray(presets) ||
      Object.values(presets).some(levels => (["Beginner", "Returning", "Advanced"] as const).some(level => {
        const reps = levels?.[level];
        return !Array.isArray(reps) || !reps.length || reps.length > maxHomeSets ||
          reps.some(n => !Number.isInteger(n) || n < 1 || n > 999);
      }))))
    throw Error("Invalid standalone set prescriptions.");
  const lists = [
    p.foundation.A,
    p.foundation.B,
    p.foundation.C,
    p.bodyweight.exercises,
  ];
  if (
    p.pairs &&
    Object.entries(p.pairs).some(
      ([key, pair]) =>
        !["A", "B", "C"].includes(key) ||
        !Array.isArray(pair) ||
        pair.length !== 2 ||
        pair[0] === pair[1] ||
        pair.some(
          (i) =>
            !Number.isInteger(i) ||
            i < 0 ||
            i >= p.foundation[key as Template].length,
        ),
    )
  )
    throw Error("Invalid exercise pairing.");
  if (
    p.version !== 1 ||
    !p.bodyweight.name ||
    p.bodyweight.maxSets > maxHomeSets ||
    lists.some(
      (list) =>
        !Array.isArray(list) ||
        !list.length ||
        list.some((id) => !library.has(id)),
    ) ||
    ![
      p.warmup,
      p.cooldown,
      p.transition,
      p.adjustment,
      // Backups written before shared pacing always contain bodyweight.pace.
      p.setPace ?? p.bodyweight.pace,
      p.bodyweight.pace ?? p.setPace,
      p.bodyweight.rest,
      p.bodyweight.maxSets,
    ].every((n) => Number.isInteger(n) && n > 0)
  )
    throw Error("Training program definitions are invalid.");
  return p;
}

// Old backups embed their program definitions. Upgrade their original defaults
// for future previews while keeping customized intervals and session snapshots.
export function upgradePrograms(p: Programs, bundled: Programs): Programs {
  // Already-installed definitions may predate the import limit.
  const home = p.bodyweight.maxSets > maxHomeSets
    ? { ...p.bodyweight, maxSets: maxHomeSets }
    : p.bodyweight;
  const bundledHome = bundled.bodyweight;
  const last = home.exercises.length - 1;
  const legacyArnold = (home.name === bundledHome.name || home.name === "Arnold home workout") &&
    home.exercises[last] === "chin" && bundledHome.exercises[last] === "pullup" &&
    home.exercises.length === bundledHome.exercises.length &&
    home.exercises.slice(0, last).every((id, index) => id === bundledHome.exercises[index]);
  let setReps = home.setReps ?? bundledHome.setReps;
  if (legacyArnold && setReps?.chin) {
    const { chin, ...remaining } = setReps;
    setReps = { ...remaining, pullup: remaining.pullup ?? chin };
  }
  return {
    ...p,
    setPace: p.setPace ?? bundled.setPace,
    bodyweight: {
      ...home,
      name: home.name === "Arnold home workout" ? bundled.bodyweight.name : home.name,
      exercises: legacyArnold ? [...bundledHome.exercises] : home.exercises,
      setReps,
      repTargets: home.repTargets ?? bundled.bodyweight.repTargets,
      pace: !home.repTargets && home.pace === 60 ? bundled.bodyweight.pace : home.pace,
      rest: !home.repTargets && home.rest === 30 ? bundled.bodyweight.rest : home.rest,
    },
  };
}
