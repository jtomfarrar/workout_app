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
export function recommend(
  e: Exercise,
  s: Settings,
  history: Session[],
  now = Date.now(),
  repFloor = 0,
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
    target: initial,
    weight: loaded ? (weights[0] ?? 0) : 0,
    reason: repFloor ? "Standalone rep target. Adjust it in the workout preview." : "Start conservatively and adjust to a comfortable target.",
  };
  const exposures = history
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
  const comfortable = (x: typeof last) =>
    complete(x) &&
    x.rows.every((v) => (v.actual ?? 0) >= v.target) &&
    (x.rows.at(-1)?.rir ?? -1) >= 2;
  const failed = (x: typeof last) =>
    complete(x) && x.rows.some((v) => (v.actual ?? 0) < min);
  if (exposures.length >= 2 && exposures.slice(0, 2).every(failed)) {
    return {
      target: min,
      weight: loaded
        ? (weights.filter((w) => w < r.weight).at(-1) ?? r.weight)
        : 0,
      reason:
        "Two exposures below the minimum. Reduce difficulty or use an easier variation.",
    };
  }
  if (!comfortable(last)) return keep;
  if (
    exposures.length >= 2 &&
    exposures
      .slice(0, 2)
      .every((x) => comfortable(x) && x.rows.every((v) => v.actual! >= max))
  ) {
    const next = weights.find((w) => w > r.weight);
    if (loaded && next && next <= r.weight * 1.25)
      return {
        target: min,
        weight: next,
        reason:
          "Two comfortable exposures at the upper limit. Try the next available weight.",
      };
    return {
      ...keep,
      target: max,
      reason: loaded
        ? "Upper target confirmed. Keep this load until a suitable increment is available."
        : "Upper target confirmed. Maintain or choose a harder variation.",
    };
  }
  return {
    ...keep,
    target: Math.max(repFloor, Math.min(max, r.target + (e.type === "seconds" ? 5 : 1))),
    reason: "All targets met with reserve. Try a small target increase.",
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
  const goals = new Map<number, { total: number; perSet: number }>();
  const level = s.experience === "Experienced" ? "advanced" : "beginner";
  ids.forEach((original, slot) => {
    const o = overrides[slot] ?? {},
      choices = alternatives(original, lib, s);
    const e = o.exercise ? lib.get(o.exercise) : choices[0];
    if (!e || !allowed(e, s)) {
      missing.push(lib.get(original)!.name);
      return;
    }
    const targets = home && e.type === "reps" ? p.bodyweight.repTargets : undefined;
    const rec = recommend(e, s, history, Date.now(), targets?.[e.id] ?? targets?.default),
      target = o.target ?? rec.target,
      weight = o.weight ?? rec.weight;
    if (
      !Number.isInteger(target) ||
      target <= 0 ||
      !Number.isFinite(weight) ||
      (e.load !== "bodyweight" && !s.weights.includes(weight))
    )
      throw Error("Choose a valid target and an available weight.");
    const sets = o.sets ?? (home ? 1 : 2),
      pace = home ? (p.bodyweight.pace ?? p.setPace) : p.setPace;
    const work = e.type === "seconds" ? Math.max(pace, target * (e.eachSide ? 2 : 1)) : pace;
    if (
      !Number.isInteger(sets) ||
      sets < 1 ||
      sets > (home ? p.bodyweight.maxSets : 5)
    )
      throw Error("Choose 1–5 sets.");
    const total = home && e.type === "reps" && original === e.id
      ? p.bodyweight.repTotals?.[original]?.[level] : undefined;
    let reason = rec.reason;
    if (total && o.target === undefined) {
      const capacity = e.id === "chin" ? s.pull : e.id === "pushup" ? s.push : null;
      const pacedReps = targets?.[e.id] ?? Math.floor(pace / e.secondsPerRep);
      reason = `Arnold’s ${level} goal is ${total} reps across all sets.`;
      if ("reviewDiscomfort" in rec) reason += " " + rec.reason;
      goals.set(slot, { total, perSet: Math.max(1, Math.min(pacedReps, capacity ?? Infinity)) });
    }
    groups.push(
      Array.from({ length: sets }, (_, i) => ({
        slot,
        original,
        exercise: e.id,
        name: e.name,
        set: i + 1,
        sets,
        target,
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
  if (home) {
    // Allocate the next interval where it adds the most reps toward an unfinished goal.
    // Once goals fit, spread the remaining time across movements as before.
    function additionalReps(group: Step[]) {
      const goal = goals.get(group[0].slot);
      return goal ? Math.max(0, Math.min(goal.perSet, goal.total - group.length * goal.perSet)) : 0;
    }
    while (true) {
      const candidates = groups.filter(g => overrides[g[0].slot]?.sets === undefined &&
        g.length < Math.min(p.bodyweight.maxSets, goals.get(g[0].slot)?.total ?? Infinity));
      candidates.sort((a, b) => additionalReps(b) - additionalReps(a) || a.length - b.length);
      const added = candidates.some(g => {
        g.push({ ...g[0], set: g.length + 1 });
        if (estimate(groups.flat(), p) <= s.minutes * 60) {
          g.forEach(x => x.sets = g.length);
          return true;
        }
        g.pop();
        return false;
      });
      if (!added) break;
    }
    for (const group of groups) {
      const goal = goals.get(group[0].slot);
      if (!goal) continue;
      const planned = Math.max(group.length, Math.min(goal.total, group.length * goal.perSet));
      group.forEach((step, i) => {
        step.target = Math.floor(planned / group.length) + (i < planned % group.length ? 1 : 0);
      });
    }
  } else {
    for (const g of [...groups].reverse()) {
      if (estimate(sequence(), p) <= s.minutes * 60) break;
      if (overrides[g[0].slot]?.sets !== undefined) continue;
      g.splice(1);
      g[0].sets = 1;
    }
    for (const g of groups.slice(0, 4)) {
      if (estimate(sequence(), p) >= s.minutes * 54) break;
      if (g.length !== 2 || overrides[g[0].slot]?.sets !== undefined) continue;
      g.push({ ...g[0], set: 3 });
      if (estimate(sequence(), p) > s.minutes * 60) g.pop();
      else g.forEach((x) => (x.sets = 3));
    }
  }
  return { steps: sequence(), missing };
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
