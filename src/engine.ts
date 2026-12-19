import type { Entry, Session, State, Step } from "./model";
import { finishHomeProgress } from "./home-progression";
import { createId } from "./id";

export function start(
  title: string,
  steps: Step[],
  warmup: number,
  cooldown: number,
  enrollment: string | null,
  index: number | null,
  now = Date.now(),
): Session {
  if (!steps.length) throw Error("Choose at least one available exercise.");
  if (steps.some((s) => !Number.isFinite(s.target) || s.target <= 0))
    throw Error("Enter a positive target for every exercise.");
  return {
    id: createId(),
    title,
    enrollment,
    index,
    started: now,
    ended: null,
    phase: "warmup",
    since: now,
    deadline: now + warmup * 1000,
    paused: null,
    pausedMs: 0,
    cursor: 0,
    steps,
    records: [],
    cooldown,
    notes: "",
    partial: false,
  };
}
export function remaining(s: Session, now = Date.now()) {
  if (s.deadline === null) return 0;
  return Math.max(
    0,
    Math.ceil((s.deadline - Math.max(s.since, s.paused ?? now)) / 1000),
  );
}
export function elapsed(s: Session, now = Date.now()) {
  return Math.max(
    0,
    Math.floor(((s.ended ?? s.paused ?? now) - s.started - s.pausedMs) / 1000),
  );
}
export function enter(
  s: Session,
  phase: Session["phase"],
  seconds: number | null,
  now: number,
) {
  s.phase = phase;
  s.since = now;
  s.deadline = seconds === null ? null : now + seconds * 1000;
}
export function beginWork(s: Session, now = Date.now()) {
  if (s.paused !== null || s.pendingRepSeconds !== undefined || !["rest", "warmup"].includes(s.phase)) return;
  if (s.cursor === s.steps.length) {
    enter(s, "cooldown", s.cooldown, now);
    return;
  }
  const step = s.steps[s.cursor];
  enter(
    s,
    "work",
    step.type === "seconds" ? step.work : step.pace || null,
    now,
  );
}
export function beginRepRest(s: Session, now = Date.now()) {
  if (s.paused !== null || s.phase !== "work") return;
  const step = s.steps[s.cursor];
  if (step.type !== "reps") return;
  // A delayed callback or reload can observe the transition after both timers expired.
  const end = Math.max(s.since, Math.min(s.deadline ?? now, now));
  s.pendingRepSeconds = Math.floor((end - s.since) / 1000);
  enter(s, "rest", step.rest, end);
}
export function togglePause(s: Session, now = Date.now()) {
  if (s.phase === "done") return;
  if (s.paused === null) {
    s.paused = now;
    return;
  }
  const delta = Math.max(0, now - s.paused);
  s.pausedMs += delta;
  s.since += delta;
  if (s.deadline !== null) s.deadline += delta;
  s.paused = null;
}
export function adjustRest(s: Session, seconds: number, now = Date.now()) {
  if (s.phase === "rest" && s.deadline !== null)
    s.deadline = Math.max(s.paused ?? now, s.deadline + seconds * 1000);
}
// Adds one more set of the exercise in progress, or of the one just finished
// during rest, directly after that exercise's last set.
export function addSet(s: Session) {
  if (s.paused !== null) return;
  const pending = s.phase === "rest" && s.pendingRepSeconds !== undefined;
  const ref =
    s.phase === "work" || pending
      ? s.steps[s.cursor]
      : s.phase === "rest" && s.cursor > 0
        ? s.steps[s.cursor - 1]
        : undefined;
  if (!ref) return;
  let last = s.steps.length - 1;
  while (s.steps[last].slot !== ref.slot) last--;
  if (last + 1 < s.cursor) return;
  s.steps.splice(last + 1, 0, { ...s.steps[last], extra: true, homePlan: undefined, set: s.steps[last].set + 1 });
  const sets = s.steps.filter((x) => x.slot === ref.slot).length;
  for (const x of s.steps) if (x.slot === ref.slot) x.sets = sets;
}
export function record(
  s: Session,
  index: number,
  values: Pick<Entry, "actual" | "weight" | "rir" | "pain" | "skipped">,
  now = Date.now(),
) {
  const pending = s.phase === "rest" && s.pendingRepSeconds !== undefined;
  if ((!pending && s.phase !== "work") || s.paused !== null || index !== s.cursor) return;
  const step = s.steps[index];
  if (!pending && step.type === "reps" && !values.skipped) return;
  if (
    values.actual !== null &&
    (!Number.isInteger(values.actual) || values.actual < 0)
  )
    throw Error("Enter a nonnegative result.");
  if (!Number.isFinite(values.weight) || values.weight < 0)
    throw Error("Enter a valid resistance.");
  if (
    values.rir !== null &&
    (!Number.isInteger(values.rir) || values.rir < 0 || values.rir > 5)
  )
    throw Error("Use a reserve rating between 0 and 5.");
  s.records.push({
    ...step,
    ...values,
    elapsed: s.pendingRepSeconds ?? Math.max(0, Math.floor((now - s.since) / 1000)),
  });
  s.cursor++;
  if (pending) {
    delete s.pendingRepSeconds;
    if (remaining(s, now) === 0) beginWork(s, now);
  } else if (s.cursor === s.steps.length) enter(s, "cooldown", s.cooldown, now);
  else enter(s, "rest", step.rest, now);
}
export function previous(s: Session, now = Date.now()) {
  if (s.paused !== null || s.phase === "done" || !s.records.length) return;
  s.records.pop();
  delete s.pendingRepSeconds;
  s.cursor = s.records.length;
  s.phase = "rest";
  beginWork(s, now);
}
export function finish(state: State, notes: string, now = Date.now()) {
  const s = state.active;
  if (!s) return;
  if (s.paused !== null) togglePause(s, now);
  s.ended = now;
  s.phase = "done";
  delete s.pendingRepSeconds;
  s.deadline = null;
  s.notes = notes;
  s.partial = s.cursor < s.steps.length || s.records.some((r) => r.skipped);
  if (!state.history.some((old) => old.id === s.id)) {
    if (state.settings) finishHomeProgress(state.settings, s, state.installed?.programs.bodyweight.maxSets ?? 5);
    state.history.push(s);
  }
  const slot = state.enrollments
    .find((e) => e.id === s.enrollment)
    ?.slots.find((x) => x.index === s.index);
  if (slot) slot.session = s.id;
  state.active = null;
}
