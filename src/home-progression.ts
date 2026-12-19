import { homeCaps, type Exercise, type HomePrescription, type Session, type Settings } from "./model";

function ceiling(startingReps: number, cap?: number) {
  return Math.min(Math.ceil(startingReps * 1.25), cap ?? 999);
}

export function homePrescription(e: Exercise, settings: Settings, history: Session[], sets: number, reps: number, maxSets: number): HomePrescription {
  const loaded = e.load !== "bodyweight";
  const saved = settings.homeProgress?.[e.id];
  const available = (unit: Settings["unit"], weight: number) =>
    !loaded || (unit === settings.unit && settings.weights.includes(weight));
  if (saved && available(saved.unit, saved.weight)) return saved;

  let weight = loaded ? settings.weights[0] ?? 0 : 0;
  let reason = "Starting from your Terminator settings and experience preset.";
  // Legacy standalone strength sessions have no kind or automatic-mode marker.
  for (const session of history.slice().reverse()) {
    if (session.enrollment !== null || session.kind || session.automaticHome) continue;
    const first = session.steps.find(step => step.exercise === e.id && !step.extra);
    if (!first) continue;
    const expected = session.steps.filter(step => step.slot === first.slot && !step.extra);
    const rows = session.records.filter(row => row.slot === first.slot && !row.extra);
    const complete = expected.every(step => step.exercise === e.id) && rows.length === expected.length;
    if (!complete || !available(rows[0].unit, rows[0].weight)) continue;
    if (rows.some(row => row.skipped || row.pain || row.actual === null || row.actual < 1 ||
      (loaded && (row.unit !== settings.unit || row.weight !== rows[0].weight)))) continue;
    sets = Math.min(maxSets, rows.length);
    reps = Math.min(...rows.map(row => Math.min(row.actual!, row.target)));
    weight = loaded ? rows[0].weight : 0;
    reason = "Starting from your most recent comparable Terminator workout.";
    break;
  }
  const target = Math.min(reps, ceiling(reps, homeCaps(settings)[e.id]));
  return { startingReps: target, targets: Array(sets).fill(target), successes: 0, weight, unit: settings.unit, reason };
}

function nextPlan(plan: HomePrescription, met: boolean, maxSets: number, cap?: number): HomePrescription {
  const next = { ...plan };
  if (!met) {
    next.successes = 0;
    next.reason = "Repeat these targets. The last workout did not qualify for an increase.";
    return next;
  }
  const max = ceiling(plan.startingReps, cap);
  if (plan.targets.length >= maxSets && plan.targets.every(n => n >= max)) {
    next.successes = 0;
    next.reason = "Set limit and rep ceiling reached. Maintain this prescription.";
    return next;
  }
  if (!plan.successes) {
    next.successes = 1;
    next.reason = "All targets met once. Repeat them once more to earn an increase.";
    return next;
  }
  next.successes = 0;
  if (plan.targets.some(n => n < max)) {
    next.targets = plan.targets.map(n => Math.min(n + 1, max));
    next.reason = "All targets met twice. Add one rep to each set below the ceiling.";
  } else {
    const sets = plan.targets.length + 1;
    const previous = plan.targets.reduce((a, b) => a + b, 0);
    const total = Math.max(previous + 1, Math.round(previous * 1.2));
    next.targets = Array.from({ length: sets }, (_, i) => Math.floor(total / sets) + Number(i < total % sets));
    next.reason = `Reached the ${max}-rep ceiling twice. Spread ${total} total reps across ${sets} sets.`;
  }
  return next;
}

// Called inside the same journal transaction that moves the session into History.
export function finishHomeProgress(settings: Settings, session: Session, maxSets: number) {
  if (!session.automaticHome || session.enrollment !== null || session.kind) return;
  const results = new Map<string, { plan: HomePrescription; met: boolean }>();
  for (const first of session.steps.filter(step => step.homePlan && !step.extra)) {
    const plan = first.homePlan!;
    const rows = session.records.filter(row => row.slot === first.slot && !row.extra);
    if (!rows.length) continue;
    const met = rows.length === plan.targets.length && rows.every((row, i) =>
      row.exercise === first.exercise && !row.skipped && !row.pain &&
      (row.rir === null || row.rir >= 2) && row.actual !== null && row.actual >= plan.targets[i] &&
      row.weight === plan.weight);
    const previous = results.get(first.exercise);
    results.set(first.exercise, { plan, met: met && (previous?.met ?? true) });
  }
  for (const [id, { plan, met }] of results) {
    (settings.homeProgress ??= {})[id] = nextPlan(plan, met, maxSets, homeCaps(settings)[id]);
  }
}

export function updateHomePreferences(previous: Settings, next: Settings) {
  const progress = structuredClone(previous.homeProgress ?? {});
  for (const [id, plan] of Object.entries(progress)) {
    const oldCap = homeCaps(previous)[id], cap = homeCaps(next)[id];
    const before = previous.homeTargets?.[id], after = next.homeTargets?.[id];
    if (before?.reps !== after?.reps || before?.sets !== after?.sets) {
      plan.startingReps = after?.reps ?? plan.startingReps;
      plan.targets = Array(after?.sets ?? plan.targets.length).fill(plan.startingReps);
    } else if (oldCap === cap && previous.automaticHome === next.automaticHome) continue;
    plan.targets = plan.targets.map(target => Math.min(target, ceiling(plan.startingReps, cap)));
    plan.successes = 0;
    plan.reason = "Settings changed. Start a new count at these targets.";
  }
  next.homeProgress = progress;
}
