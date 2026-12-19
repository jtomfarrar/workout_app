import { homePrescription } from "./home-progression";
import { arnoldLevel } from "./model";
import type {
  Exercise,
  Programs,
  Session,
  Settings,
  Step,
  Template,
} from "./model";

export type Library = Map<string, Exercise>;
export function allowed(e: Exercise, s: Settings) {
  if (!s.gear.includes(e.equipment) || s.avoid.includes(e.id)) return false;
  if (e.equipment === "bar" && (s.pull ?? 0) < 1) return false;
  if (["pushup", "close-pushup"].includes(e.id) && s.push === 0) return false;
  return true;
}
export function alternatives(id: string, lib: Library, s: Settings) {
  const e = lib.get(id)!;
  const all = [...lib.values()].filter((x) => allowed(x, s));
  const order = [
    e.id,
    e.alternative,
    ...all.filter((x) => x.pattern === e.pattern).map((x) => x.id),
  ];
  // Follow alternatives through an unavailable intermediate (e.g. bar -> row -> prone W).
  let next = lib.get(e.alternative);
  const visited = new Set([id]);
  while (next && !visited.has(next.id)) {
    visited.add(next.id);
    order.push(next.id);
    next = lib.get(next.alternative);
  }
  return [...new Set(order)]
    .map((key) => lib.get(key)!)
    .filter((x) => allowed(x, s));
}
// During a session the saved order is fixed. A replacement at the bar must
// fit entirely into the opening or closing exercise block.
export function playerAlternatives(session: Session, lib: Library, settings: Settings) {
  const { steps, cursor } = session;
  const current = steps[cursor];
  const last = steps.map(step => step.slot).lastIndexOf(current.slot);
  const opening = steps.slice(0, cursor).every(step => lib.get(step.exercise)?.equipment === "bar") &&
    steps.slice(cursor, last + 1).every(step => step.slot === current.slot);
  const closing = steps.slice(cursor).every(step => step.slot === current.slot);
  return alternatives(current.original, lib, settings)
    .filter(e => e.equipment !== "bar" || opening || closing);
}

export function recommend(
  e: Exercise,
  s: Settings,
  history: Session[],
  now = Date.now(),
  repFloor = 0,
  foundation = false,
) {
  const weights = s.weights;
  const min = Math.max(e.range[0], repFloor),
    // Keep room for the existing rep progression when a workout raises the range.
    max = repFloor > e.range[1] ? min + (e.range[1] - e.range[0]) : e.range[1],
    loaded = e.load !== "bodyweight";
  const initial =
    e.id === "pushup" && s.push !== null
      ? Math.max(1, repFloor, Math.min(min, s.push))
      : min;
  const base = {
    sets: 2,
    target: initial,
    weight: loaded ? (weights[0] ?? 0) : 0,
    reason: repFloor ? "Standalone rep target. Adjust it in the workout preview." : "Start conservatively and adjust to a comfortable target.",
  };
  const relevant = foundation ? history.filter(h => h.enrollment !== null) : history;
  const exposures = relevant
    .filter((h) => h.kind !== "seven-minute")
    .map((h) => ({ h, rows: h.records.filter((r) => r.exercise === e.id) }))
    .filter((x) => x.rows.length)
    .reverse();
  const last = exposures[0];
  if (!last) return base;
  const r = last.rows.at(-1)!;
  if (loaded && (r.unit !== s.unit || !weights.includes(r.weight)))
    return {
      ...base,
      reason:
        "Equipment or units changed. Confirm a comfortable available weight.",
    };
  const keep = {
    sets: foundation && r.sets >= 3 ? 3 : 2,
    target: Math.max(r.target, repFloor),
    weight: r.weight,
    reason: r.target < repFloor ? base.reason :
      "Repeat the last prescription until performance and reserve support a change.",
  };
  if (last.rows.some((x) => x.pain))
    return {
      ...keep,
      reviewDiscomfort: true,
      reason:
        "Discomfort flagged. Stop and review this exercise before training it again.",
    };
  if (now - (last.h.ended ?? now) > 21 * 86400000)
    return {
      ...base,
      reason:
        "Returning after a break. Recheck a conservative starting prescription.",
    };
  const complete = (x: typeof last) =>
    !x.h.partial &&
    x.rows.length ===
      x.h.steps.filter((step) => step.exercise === e.id).length &&
    x.rows.every(
      (v) =>
        !v.skipped &&
        !v.pain &&
        v.actual !== null &&
        v.weight === r.weight &&
        (!loaded || v.unit === r.unit),
    );
  const metTargets = (x: typeof last) =>
    complete(x) && x.rows.every(v =>
      v.actual! >= v.target && (!foundation || v.rir === null || v.rir >= 2));
  const comfortable = (x: typeof last) => metTargets(x) && (x.rows.at(-1)?.rir ?? -1) >= 2;
  const recent = exposures.slice(0, 2);
  const twoRecent = recent.length === 2 && now - (recent[1].h.ended ?? now) <= 21 * 86400000;
  if (twoRecent && recent.every(x => complete(x) && x.rows.some(v => v.actual! < min))) {
    return {
      ...base,
      target: min,
      weight: loaded
        ? (weights.filter((w) => w < r.weight).at(-1) ?? r.weight)
        : 0,
      reason:
        "Two exposures below the minimum. Reduce difficulty or use an easier variation.",
    };
  }
  if (foundation && fatigue(relevant))
    return { ...keep, reason: "Recent sessions showed low reserve across several exercises. Hold this prescription and review recovery." };

  // An unrated completion is evidence of performance, but not evidence of spare capacity.
  const repeatSuccess = foundation && twoRecent && recent.every(x =>
    metTargets(x) && x.rows.every(v => v.target === r.target && v.sets === r.sets));
  if (!comfortable(last) && !repeatSuccess) return keep;

  const confirmedReserve = twoRecent && recent.every(comfortable);
  const atCeilingTwice = (confirmedReserve || (repeatSuccess && r.target === max)) &&
    recent.every(x => x.rows.every(v => v.actual! >= max));
  if (atCeilingTwice) {
    const next = weights.find((w) => w > r.weight);
    const canLoad = loaded && next !== undefined && next <= r.weight * 1.25;
    if (canLoad && confirmedReserve)
      return {
        ...keep,
        target: min,
        weight: next,
        reason: "Two comfortable exposures at the upper limit. Try the next available weight.",
      };
    if (!canLoad && r.target === max && repeatSuccess && r.sets === 2) {
      // Spread slightly more total work across three sets, within the exercise range.
      const increment = e.type === "seconds" ? 5 : 1;
      const perSet = increment * Math.ceil((2 * max + increment) / (3 * increment));
      return {
        ...keep,
        sets: 3,
        target: Math.min(max, Math.max(min, perSet)),
        reason: "You reached the upper target twice. Build volume across three sets.",
      };
    }
    return {
      ...keep,
      target: max,
      reason: canLoad
        ? "Upper target reached. Record your final-set reserve to assess a weight increase."
        : "Upper target reached. Maintain this prescription or choose a harder variation.",
    };
  }
  const target = Math.min(max, r.target + (e.type === "seconds" ? 5 : 1));
  if (target <= r.target) return keep;
  return {
    ...keep,
    target,
    reason: comfortable(last)
      ? "All targets met with reserve. Try a small target increase."
      : "All targets met at the same prescription in two workouts. Try a small target increase.",
  };
}
export function fatigue(history: Session[]) {
  const recent = history.filter((h) => h.kind !== "seven-minute").slice(-2);
  return (
    recent.length === 2 &&
    recent
      .every(
        (h) =>
          new Set(
            h.records
              .filter((r) => r.rir !== null && r.rir <= 1)
              .map((r) => r.exercise),
          ).size >= 2,
      )
  );
}
export interface Override {
  exercise?: string;
  sets?: number;
  target?: number;
  weight?: number;
}
export function draft(
  template: Template | "home",
  p: Programs,
  lib: Library,
  s: Settings,
  history: Session[],
  overrides: Record<number, Override> = {},
) {
  const home = template === "home",
    ids = home ? p.bodyweight.exercises : p.foundation[template];
  const groups: Step[][] = [],
    missing: string[] = [];
  const level = arnoldLevel(s.experience);
  const automatic = home && s.automaticHome;
  const relevant = automatic ? history.filter(h => h.enrollment === null && !h.kind) : history;
  ids.forEach((original, slot) => {
    const o = overrides[slot] ?? {},
      choices = alternatives(original, lib, s);
    const e = o.exercise ? lib.get(o.exercise) : choices[0];
    if (!e || !allowed(e, s)) {
      missing.push(lib.get(original)!.name);
      return;
    }
    const targets = home && e.type === "reps" ? p.bodyweight.repTargets : undefined;
    const preset = home ? p.bodyweight.setReps?.[original]?.[level] : undefined;
    const saved = home ? s.homeTargets?.[original] : undefined;
    const savedReps = e.type === "reps" && (!automatic || original === e.id) ? saved?.reps : undefined;
    const usePresetReps = preset && e.id === original && e.type === "reps";
    const rec = recommend(e, s, relevant, Date.now(), targets?.[e.id] ?? targets?.default, !home);
    const defaultSets = saved?.sets ?? (home ? Math.min(preset?.length ?? 2, p.bodyweight.maxSets) : rec.sets);
    const startingReps = savedReps ?? (usePresetReps ? preset[0] :
      Math.max(e.range[0], targets?.[e.id] ?? targets?.default ?? 0));
    const defaultTarget = savedReps ?? (usePresetReps ? preset[0] : rec.target);
    const plan = automatic && e.type === "reps"
      ? homePrescription(e, s, relevant, defaultSets, startingReps, p.bodyweight.maxSets)
      : undefined;
    const target = o.target ?? plan?.targets[0] ?? defaultTarget;
    const weight = o.weight ?? plan?.weight ?? rec.weight;
    if (
      !Number.isInteger(target) ||
      target <= 0 ||
      !Number.isFinite(weight) ||
      (e.load !== "bodyweight" && !s.weights.includes(weight))
    )
      throw Error("Choose a valid target and an available weight.");
    const sets = o.sets ?? plan?.targets.length ?? defaultSets,
      pace = home ? (p.bodyweight.pace ?? p.setPace) : p.setPace;
    const work = e.type === "seconds" ? Math.max(pace, target * (e.eachSide ? 2 : 1)) : pace;
    if (
      !Number.isInteger(sets) ||
      sets < 1 ||
      sets > (home ? p.bodyweight.maxSets : 5)
    )
      throw Error("Choose 1–5 sets.");
    let reason = rec.reason;
    if (usePresetReps) {
      reason = `${level} Arnold workout prescription.`;
      if ("reviewDiscomfort" in rec) reason += " " + rec.reason;
    }
    if (saved?.sets !== undefined || savedReps !== undefined) reason = "Using your Terminator Home Workout settings. " + rec.reason;
    const track = plan && sets === plan.targets.length && weight === plan.weight &&
      (o.target === undefined || plan.targets.every(n => n === o.target));
    if (plan) {
      reason = track ? plan.reason : "Adjusted for this workout. Automatic targets resume next time.";
      if ("reviewDiscomfort" in rec) reason += " " + rec.reason;
    }
    const perSet = plan?.targets ?? (usePresetReps && savedReps === undefined ? preset : [target]);
    groups.push(
      Array.from({ length: sets }, (_, i) => ({
        ...(track && i === 0 ? { homePlan: plan } : {}),
        slot,
        original,
        exercise: e.id,
        name: e.name,
        set: i + 1,
        sets,
        target: o.target ?? perSet[Math.min(i, perSet.length - 1)],
        type: e.type,
        weight: e.load === "bodyweight" ? 0 : weight,
        load: e.load,
        unit: s.unit,
        eachSide: e.eachSide,
        pace,
        rest: home ? p.bodyweight.rest : e.rest,
        work,
        reason:
          reason +
          (o.target !== undefined || o.weight !== undefined
            ? " User-adjusted prescription."
            : ""),
      })),
    );
  });
  function sequence() {
    const pair = !home && p.pairs?.[template];
    if (!pair) return groups.flat();
    const first = groups.find((g) => g[0].slot === pair[0]),
      second = groups.find((g) => g[0].slot === pair[1]);
    if (!first || !second) return groups.flat();
    const paired: Step[] = [];
    for (let i = 0; i < Math.max(first.length, second.length); i++) {
      if (first[i]) paired.push(first[i]);
      if (second[i]) paired.push(second[i]);
    }
    return groups.flatMap((g) =>
      g === first ? paired : g === second ? [] : g,
    );
  }
  // Keep bar slots (including substitutions) together after any paired sets.
  // Slot IDs stay stable for preview edits and previously saved sessions.
  const closing = groups.filter(([step]) =>
    lib.get(step.original)!.equipment === "bar" || lib.get(step.exercise)!.equipment === "bar");
  const closingSlots = new Set(closing.map(([step]) => step.slot));
  const steps = sequence().filter(step => !closingSlots.has(step.slot)).concat(closing.flat());
  return { steps, missing };
}
export function estimate(steps: Step[], p: Programs) {
  let seconds = p.warmup + p.cooldown;
  steps.forEach((s, i) => {
    const prev = steps[i - 1];
    seconds += s.work + (i < steps.length - 1 || s.type === "reps" ? s.rest : 0);
    if (!prev || prev.slot !== s.slot)
      seconds += p.transition + (s.load === "bodyweight" ? 0 : p.adjustment);
  });
  return seconds;
}
