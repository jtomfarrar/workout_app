import { expect, test } from "vitest";
import exercises from "../public/data/exercises.json";
import programs from "../public/data/programs.json";
import { catalog, defaults, empty, type Exercise, type Session, type State, type Step } from "../src/model";
import { draft } from "../src/training";
import { addSet, finish, start } from "../src/engine";
import { backup, restore } from "../src/backup";
import { updateHomePreferences } from "../src/home-progression";

const lib = catalog(exercises as Exercise[]);
function profile(): State {
  return { ...empty(), settings: { ...defaults(), automaticHome: true, experience: "Returning" } };
}
function preview(s: State, overrides = {}) {
  return draft("home", programs, lib, s.settings!, s.history, overrides).steps;
}
const split = (steps: Step[], id = "situp") => steps.filter(x => x.exercise === id).map(x => x.target);
function workout(s: State, steps = preview(s), edit?: (session: Session) => void) {
  const session = start("Terminator", steps, 0, 0, null, null);
  session.automaticHome = s.settings!.automaticHome;
  session.records = steps.map(step => ({ ...step, actual: step.target, rir: null, pain: false, skipped: false, elapsed: 45 }));
  edit?.(session);
  session.cursor = session.records.length;
  s.active = session;
  finish(s, "");
}
test("two hands-free workouts at the sit-up cap earn a 20% total increase exactly once", () => {
  const s = profile();
  expect(split(preview(s))).toEqual([25, 25]);
  workout(s);
  expect(split(preview(s))).toEqual([25, 25]);
  workout(s);
  finish(s, "");
  expect(split(preview(s))).toEqual([20, 20, 20]);
  const restored = restore(backup(s, lib, programs));
  workout(restored);
  workout(restored);
  expect(split(preview(restored))).toEqual([21, 21, 21]);
});
test.each([
  [3, 8, [8, 7, 7, 7]],
  [2, 5, [4, 4, 4]],
  [1, 1, [1, 1]],
  [5, 5, [5, 5, 5, 5, 5]],
])("redistributes %s sets of %s with rounding and a five-set ceiling", (sets, reps, expected) => {
  const s = profile();
  s.settings!.homeTargets = { situp: { sets, reps } };
  s.settings!.homeRepCaps = { situp: reps };
  workout(s);
  workout(s);
  expect(split(preview(s))).toEqual(expected);
});
test.each(["miss", "skipped", "pain", "low reserve", "unfinished"])("%s clears only the affected exercise's success count", outcome => {
  const s = profile();
  workout(s);
  workout(s, preview(s), session => {
    const index = session.records.findIndex(r => r.exercise === "situp");
    const row = session.records[index];
    if (outcome === "miss") row.actual = row.target - 1;
    if (outcome === "skipped") row.skipped = true;
    if (outcome === "pain") row.pain = true;
    if (outcome === "low reserve") row.rir = 1;
    if (outcome === "unfinished") session.records.splice(index + 1);
  });
  expect(split(preview(s))).toEqual([25, 25]);
  expect(split(preview(s), "pushup")).toEqual([21, 21]);
  workout(s);
  expect(split(preview(s))).toEqual([25, 25]);
});
test("only comparable standalone history seeds the baseline, with no credit for old successes", () => {
  const s = profile();
  s.settings!.automaticHome = false;
  const old = preview(s, {3: {sets: 3, target: 30}});
  workout(s, old, session => { session.records.find(r => r.exercise === "situp")!.actual = 24; });
  workout(s, old, session => { session.enrollment = "foundation"; });
  workout(s, old, session => { session.kind = "seven-minute"; });
  s.settings!.automaticHome = true;
  expect(split(preview(s))).toEqual([24, 24, 24]);
  workout(s);
  expect(split(preview(s))).toEqual([24, 24, 24]);
  workout(s);
  expect(split(preview(s))).toEqual([25, 25, 25]);
});
test("one-workout edits and extras preserve the automatic prescription", () => {
  const s = profile();
  workout(s, preview(s, {3: {target: 30}}));
  expect(split(preview(s))).toEqual([25, 25]);
  workout(s, preview(s), session => {
    session.cursor = session.steps.findIndex(x => x.exercise === "situp");
    session.phase = "work";
    addSet(session);
    const index = session.steps.findIndex(x => x.extra);
    session.records.splice(index, 0, { ...session.records[index - 1], ...session.steps[index], actual: 1 });
  });
  expect(split(preview(s))).toEqual([25, 25]);
  workout(s);
  expect(split(preview(s))).toEqual([20, 20, 20]);
});
test("cap edits clamp the next preview, reset successes, and allow the sit-up default to be cleared", () => {
  const s = profile();
  workout(s);
  const old = s.settings!;
  s.settings = { ...old, homeRepCaps: { situp: 18 } };
  updateHomePreferences(old, s.settings);
  expect(split(preview(s))).toEqual([18, 18]);
  workout(s);
  expect(split(preview(s))).toEqual([18, 18]);
  const lowered = s.settings;
  s.settings = { ...lowered, homeRepCaps: {} };
  updateHomePreferences(lowered, s.settings);
  workout(s);
  workout(s);
  expect(split(preview(s))).toEqual([19, 19]);
});
test("a substitute has independent targets and timed substitutions retain their duration", () => {
  const s = profile();
  s.settings!.homeRepCaps = { "knee-pushup": 8 };
  const sub = {0: {exercise: "knee-pushup"}};
  workout(s, preview(s, sub));
  workout(s, preview(s, sub));
  expect(split(preview(s, sub), "knee-pushup")).toEqual([7, 6, 6]);
  expect(split(preview(s), "pushup")).toEqual([20, 20]);
  const timed = preview(s, {0: {exercise: "plank"}}).find(x => x.exercise === "plank")!;
  expect(timed.target).toBe(15);
  expect(timed.homePlan).toBeUndefined();
});
test("a loaded substitute seeds from available Terminator resistance and requires the same actual weight", () => {
  const s = profile();
  Object.assign(s.settings!, { automaticHome: false, weights: [5, 10], gear: ["floor", "dumbbell"] });
  const slot = {1: {exercise: "floor-press"}};
  workout(s, preview(s, {1: {exercise: "floor-press", weight: 10, target: 12}}));
  s.settings!.automaticHome = true;
  const next = preview(s, slot);
  expect(next.find(x => x.exercise === "floor-press")).toMatchObject({weight: 10, target: 12});
  workout(s, next);
  workout(s, preview(s, slot), session => {
    session.records.find(r => r.exercise === "floor-press")!.weight = 5;
  });
  expect(s.settings!.homeProgress!["floor-press"].successes).toBe(0);
  s.settings!.weights = [5];
  expect(preview(s, slot).find(x => x.exercise === "floor-press")!.weight).toBe(5);
});
test("backup validates progression and preserves the active prescription and explicit empty caps", () => {
  const s = profile();
  s.settings!.homeRepCaps = {};
  workout(s);
  s.active = start("Terminator", preview(s), 240, 60, null, null);
  s.active.automaticHome = true;
  const raw = backup(s, lib, programs);
  const copy = restore(raw);
  expect(copy.active).toEqual(s.active);
  expect(copy.settings?.homeRepCaps).toEqual({});
  const invalid = JSON.parse(raw);
  invalid.state.settings.homeProgress.situp.targets = [];
  expect(() => restore(JSON.stringify(invalid))).toThrow();
  const legacy = profile();
  delete legacy.settings!.automaticHome;
  const fixed = restore(backup(legacy, lib, programs));
  expect(preview(fixed).some(step => step.homePlan)).toBe(false);
});
