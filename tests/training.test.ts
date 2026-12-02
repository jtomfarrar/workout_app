import { expect, test } from "vitest";
import exercises from "../public/data/exercises.json";
import p from "../public/data/programs.json";
import {
  catalog,
  defaults,
  empty,
  upgradePrograms,
  installedCatalog,
  updateSessionNames,
  type Step,
  type Exercise,
  type Entry,
  type Template,
} from "../src/model";
import { draft, estimate, recommend, fatigue, playerAlternatives } from "../src/training";
import { day, enroll, reschedule, changeDays } from "../src/scheduler";
import { start, beginWork, beginRepRest, record, finish } from "../src/engine";
import { backup, restore, csv } from "../src/backup";
const lib = catalog(exercises as Exercise[]),
  settings = {
    ...defaults(),
    weights: [10, 12, 20],
    gear: ["dumbbell", "floor", "bar"],
    pull: 3,
  };
test.each([
  [8, 2, [1, 4], 16],
  [12, 3, [1, 3, 5], 36],
] as const)("enrollment length %i and frequency %i", (w, f, ds, n) => {
  const e = enroll("2026-02-25", w, f, [...ds]);
  expect(e.slots.length).toBe(n);
  expect(new Set(e.slots.map((x) => x.date)).size).toBe(n);
  expect(e.slots.every((x) => e.days.includes(day(x.date).getDay()))).toBe(
    true,
  );
  expect(e.slots.slice(0, 4).map((x) => x.template)).toEqual([
    "A",
    "B",
    "C",
    "A",
  ]);
});
test("invalid and leap dates, recovery spacing and changed weekdays", () => {
  expect(() => day("2026-02-29")).toThrow();
  expect(day("2028-02-29").getDate()).toBe(29);
  expect(() => enroll("2026-01-01", 8, 2, [1, 1])).toThrow();
  const e = enroll("2026-03-02", 8, 2, [1, 4]);
  reschedule(e, 0, "2026-03-05");
  expect(e.slots[0].template).toBe("A");
  expect(e.slots[1].date).toBe("2026-03-09");
  expect(() => reschedule(e, 1, "2026-03-06")).toThrow();
  e.slots[0].session = "done";
  changeDays(e, [2, 5], "2026-03-06");
  expect(e.slots[0].date).toBe("2026-03-05");
  expect(day(e.slots[1].date).getDay()).toBe(5);
});
test("time budget includes both sides, transitions, adjustment and rest", () => {
  const d = draft("B", p, lib, settings, []),
    row = d.steps.find((x) => x.exercise === "db-row")!;
  expect(row.eachSide).toBe(true);
  expect(row.work).toBe(45); // Both sides share the timed rep set.
  const hold = draft("B", p, lib, settings, [], {4: {target: 30}}).steps.find(x=>x.exercise==="side-plank")!;
  expect(hold.work).toBe(60);
  const timed = start("Hold", [hold], 0, 0, "program", 0, 0);
  beginWork(timed, 0);
  expect(timed.deadline).toBe(60000);
  expect(estimate([row], p)).toBe(
    p.warmup + p.cooldown + row.work + row.rest + p.transition + p.adjustment,
  );
  const short = draft("home", p, lib, { ...settings, minutes: 10 }, []);
  expect(short.steps).toHaveLength(17);
  expect(estimate(short.steps, p)).toBeGreaterThan(600);
  const home = draft("home", p, lib, settings, []);
  expect(estimate(home.steps, p)).toBeLessThanOrEqual(1800);
  expect(home.steps.every((s) => s.work === 45 && s.pace === 45 && s.rest === 15)).toBe(true);
});
test.each([
  ["Beginner", [15,5,10,20,10,15,10,10,5], 2],
  ["Returning", [20,10,15,25,15,20,15,15,5], 2],
  ["Experienced", [20,10,15,25,15,20,15,15,5], 3],
] as const)("Arnold prescribes each %s set regardless of the time budget", (experience, reps, sets) => {
  for (const minutes of [10, 60]) {
    const profile = {...settings, minutes, experience, gear: [...settings.gear, "supports"]};
    const {steps} = draft("home", p, lib, profile, []);
    for (const [slot, target] of reps.entries()) {
      const group = steps.filter(step => step.slot === slot);
      if (slot === 8) expect(group[0]).toMatchObject({ exercise: "pullup", name: "Pull-ups" });
      const count = experience === "Beginner" && slot === 8 ? 1 : sets;
      expect(group.map(step => step.target)).toEqual(Array(count).fill(target));
      expect(group.every(step => step.sets === count && step.work === 45 && step.rest === 15)).toBe(true);
    }
  }
});
test("Arnold accepts manual sets and reps and uses the performed substitute's prescription", () => {
  const profile = {...settings, push: 4, gear: [...settings.gear, "supports"]};
  const split = draft("home", p, lib, profile, [], {0:{sets:3}}).steps;
  expect(split.filter(x => x.slot === 0).map(x => x.target)).toEqual([15,15,15]);
  const adjusted = draft("home", p, lib, profile, [], {
    0: { exercise: "knee-pushup" }, 3: {target: 7}, 4: {exercise:"plank"}
  }).steps;
  expect(adjusted.find(x=>x.slot===0)?.target).toBe(10);
  expect(adjusted.find(x=>x.slot===3)?.target).toBe(7);
  expect(adjusted.find(x=>x.slot===4)?.target).toBe(lib.get("plank")!.range[0]);
  expect(draft("C", p, lib, profile, []).steps.find(x=>x.exercise==="pushup")?.target).toBe(4);
});
test("old program backups gain new standalone defaults while preserving custom intervals", () => {
  const legacy = {...p, bodyweight:{...p.bodyweight, repTargets:undefined, setReps:undefined, pace:60, rest:30}};
  Reflect.deleteProperty(legacy, "setPace");
  const previous = {...p, bodyweight: {...p.bodyweight, setReps: undefined, name: "Arnold home workout"}};
  expect(upgradePrograms(previous, p).bodyweight).toEqual(p.bodyweight);
  const oldTotals = {...previous, bodyweight: {...previous.bodyweight, repTotals: { pushup: {beginner: 25, advanced: 50} }}};
  const upgraded = upgradePrograms(oldTotals, p);
  expect(draft("home", upgraded, lib, {...settings, experience: "Returning"}, []).steps
    .filter(step => step.original === "pushup").map(step => step.target)).toEqual([20, 20]);
  expect(upgradePrograms(legacy,p).setPace).toBe(45);
  expect(upgradePrograms(legacy,p).bodyweight).toEqual(p.bodyweight);
  expect(upgradePrograms({...legacy, bodyweight:{...legacy.bodyweight,pace:50,rest:20}},p).bodyweight)
    .toMatchObject({pace:50,rest:20,repTargets:p.bodyweight.repTargets});
});
test("older Arnold definitions adopt overhand pull-ups for future workouts", () => {
  const { pullup, ...presets } = p.bodyweight.setReps;
  const legacy = { ...p.bodyweight,
    exercises: [...p.bodyweight.exercises.slice(0, -1), "chin"],
    setReps: { ...presets, chin: { ...pullup, Returning: [4, 6] } },
  };
  const upgraded = upgradePrograms({ ...p, bodyweight: legacy }, p);
  const sets = draft("home", upgraded, lib, { ...settings, experience: "Returning" }, []).steps.slice(-2);
  expect(sets.map(s => [s.exercise, s.target])).toEqual([["pullup", 4], ["pullup", 6]]);
  expect(upgradePrograms(upgraded, p)).toEqual(upgraded);
  const custom = { ...legacy, exercises: ["pushup", "chin"] };
  expect(upgradePrograms({ ...p, bodyweight: custom }, p).bodyweight).toEqual(custom);
});
test("every Foundation set uses the shared pace and the exercise's own rest", () => {
  for (const template of ["A", "B", "C"] as const) {
    const steps = draft(template, p, lib, settings, []).steps;
    for (const step of steps) {
      expect(step.pace).toBe(45);
      expect(step.work).toBeGreaterThanOrEqual(45);
      expect(step.rest).toBe(30);
    }
  }
});
test("capacity, equipment, exclusions and substitution preserve appropriate targets", () => {
  const s = { ...settings, pull: 0, avoid: ["pushup"] };
  const d = draft("home", p, lib, s, []);
  expect(
    d.steps.some((x) =>
      ["pushup", "pullup", "chin", "dip", "body-row"].includes(x.exercise),
    ),
  ).toBe(false);
  expect(
    d.steps.some((x) => x.original === "pullup" && x.exercise === "db-row"),
  ).toBe(true);
});
function exposure(
  actual: number,
  rir: number | null,
  extra: Partial<Entry> = {},
) {
  const step = { ...draft("A", p, lib, settings, []).steps[0], target: 12 };
  const h = start("Test", [step], 0, 0, null, null, 0);
  beginWork(h, 10);
  beginRepRest(h, 45);
  record(
    h,
    0,
    { actual, rir, weight: 10, pain: false, skipped: false, ...extra },
    50,
  );
  const s = empty();
  s.active = h;
  finish(s, "", 1000);
  return s.history[0];
}
test("smallest available load after two successful exposures only", () => {
  const h = exposure(12, 2),
    e = lib.get("goblet")!;
  expect(recommend(e, settings, [h], 2000).weight).toBe(10);
  expect(recommend(e, settings, [h, h], 2000)).toMatchObject({
    weight: 12,
    target: 8,
  });
  expect(
    recommend(e, { ...settings, weights: [10, 20] }, [h, h], 2000).weight,
  ).toBe(10);
});
test("partial, missing evidence, difficult, pain and extended break freeze or reduce progression", () => {
  const e = lib.get("goblet")!,
    h = exposure(12, 2);
  for (const last of [
    { ...h, partial: true },
    exposure(12, null),
    exposure(12, 0),
    exposure(12, 2, { pain: true }),
  ])
    expect(recommend(e, settings, [h, last], 2000).weight).toBe(10);
  expect(recommend(e, settings, [h, h], 30 * 86400000).target).toBe(8);
  expect(
    recommend(e, settings, [exposure(5, 2), exposure(6, 2)], 2000).reason,
  ).toContain("below");
  expect(fatigue([h, h])).toBe(false);
});
test("versioned JSON round trip, duplicate restore, invalid import, CSV quoting", () => {
  const s = empty();
  s.settings = settings;
  s.history = [exposure(11, 3)];
  s.history[0].notes = 'A, "B"';
  const raw = backup(s, lib, p),
    again = restore(raw);
  expect(again.history).toEqual(s.history);
  expect(restore(backup(again, lib, p)).history.length).toBe(1);
  expect(csv(again)).toContain('"A, ""B"""');
  expect(() => restore(raw.replace('"warmup": 240', '"warmup": -1'))).toThrow();
  expect(() =>
    restore(raw.replace('"phase": "done"', '"phase": "work"')),
  ).toThrow();
});
test("restores supported set limits and repairs older installed definitions", () => {
  const withLimit = (maxSets: number) => ({ ...p, bodyweight: { ...p.bodyweight, maxSets } });
  for (const limit of [1, 3, 5]) {
    const restored = restore(backup(empty(), lib, withLimit(limit)));
    expect(restored.installed!.programs.bodyweight.maxSets).toBe(limit);
  }
  expect(() => restore(backup(empty(), lib, withLimit(6)))).toThrow();
  expect(upgradePrograms(withLimit(6), p)).toEqual(p);
});
test("Foundation estimates the prescribed work independently of preferred minutes", () => {
  for (const t of ["A", "B", "C"] as Template[]) {
    const baseline = draft(t, p, lib, settings, []).steps;
    const short = draft(t, p, lib, { ...settings, minutes: 10 }, []).steps;
    expect(short).toEqual(baseline);
    expect(estimate(short, p)).toBeGreaterThan(600);
    expect(draft(t, p, lib, { ...settings, minutes: 60 }, []).steps).toEqual(baseline);
  }
});

function completed(steps: Step[], enrollment: string | null = "foundation") {
  const session = start("Workout", steps, 0, 0, enrollment, enrollment ? 0 : null);
  session.records = steps.map(step => ({
    ...step, actual: step.target, rir: null, skipped: false, pain: false, elapsed: step.work,
  }));
  session.ended = Date.now();
  session.phase = "done";
  session.cursor = steps.length;
  return session;
}

test("Foundation increases reps and hold targets after repeated unrated work in the program", () => {
  const initial = draft("A", p, lib, settings, []).steps;
  const first = completed(initial);
  const standalone = completed(initial, null);
  const next = (history: typeof first[]) => draft("A", p, lib, settings, history).steps;
  expect(next([first, standalone]).map(s => s.target)).toEqual(initial.map(s => s.target));
  const increased = next([first, standalone, completed(initial)]);
  expect(increased.map(s => s.target)).toEqual(initial.map(s => s.target + (s.type === "seconds" ? 5 : 1)));
  expect(next([first, completed(initial), completed(increased)]).map(s => s.target))
    .toEqual(increased.map(s => s.target));
  for (const issue of [{ rir: 1 }, { actual: 0 }, { skipped: true }, { pain: true }]) {
    const difficult = completed(initial);
    Object.assign(difficult.records[0], issue);
    expect(next([first, difficult])[0].target).toBe(initial[0].target);
  }
  expect(next([first, { ...first, partial: true }])[0].target).toBe(initial[0].target);
});

test("two top-range completions can add a third set when a heavier weight is unavailable", () => {
  const profile = { ...settings, weights: [10, 20], minutes: 10 };
  const initial = draft("A", p, lib, profile, []).steps.map(step => ({
    ...step, target: lib.get(step.exercise)!.range[1],
  }));
  const log = [completed(initial), completed(initial)];
  const next = draft("A", p, lib, profile, log).steps;
  for (const step of initial) {
    const group = next.filter(s => s.slot === step.slot);
    expect(group).toHaveLength(3);
    expect(group.reduce((sum, s) => sum + s.target, 0)).toBeGreaterThan(2 * step.target);
    expect(group[0].weight).toBe(step.weight);
  }
  expect(draft("A", p, lib, profile, [...log, completed(next)]).steps.map(s => s.sets))
    .toEqual(next.map(s => s.sets));
  const unrated = draft("A", p, lib, settings, log).steps.find(s => s.exercise === "goblet")!;
  expect(unrated).toMatchObject({ weight: 10, target: 12, sets: 2 });
  for (const h of log) for (const row of h.records) row.rir = 2;
  expect(draft("A", p, lib, settings, log).steps.find(s => s.exercise === "goblet"))
    .toMatchObject({ weight: 12, target: 8 });
});

test("installed definitions adopt 30-second rests and retain custom intervals and saved steps", () => {
  const legacy = { ...lib.get("goblet")!, rest: 75 };
  const custom = { ...lib.get("plank")!, rest: 40 };
  const oldSteps = draft("A", p, lib, settings, []).steps.map(s => ({ ...s, rest: 75 }));
  const session = completed(oldSteps);
  const merged = installedCatalog(lib, [legacy, custom]);
  const next = draft("A", p, merged, settings, [session]).steps;
  expect(next.find(s => s.exercise === "goblet")?.rest).toBe(30);
  expect(next.find(s => s.exercise === "plank")?.rest).toBe(40);
  expect(session.steps.every(s => s.rest === 75)).toBe(true);
});

test("bar work closes Foundation and Arnold sessions, including substitutions and extra sets", () => {
  for (const template of ["A", "C", "home"] as const) {
    const steps = draft(template, p, lib, settings, []).steps;
    const bar = steps.filter(step => lib.get(step.exercise)!.equipment === "bar");
    expect(bar.length).toBeGreaterThan(0);
    expect(steps.slice(-bar.length)).toEqual(bar);
    const slot = bar[0].slot;
    const adjusted = draft(template, p, lib, settings, [], { [slot]: { exercise: "chin", sets: 3 } }).steps;
    expect(adjusted.slice(-3).map(step => step.exercise)).toEqual(["chin", "chin", "chin"]);
    const fallback = draft(template, p, lib, { ...settings, pull: 0 }, []).steps;
    expect(fallback.at(-1)).toMatchObject({ slot, exercise: "db-row" });
  }
  const group = draft("A", p, lib, settings, []).steps;
  const bar = group.filter(step => step.original === "pullup");
  const other = group.find(step => step.exercise === "goblet")!;
  for (const [steps, cursor, allowBar] of [
    [[...bar, other], 0, true],
    [[other, ...bar], 1, true],
    [[other, ...bar, other], 1, false],
    [[bar[0], other, bar[1]], 0, false],
  ] as const) {
    const session = completed([...steps]);
    session.cursor = cursor;
    expect(playerAlternatives(session, lib, settings).some(e => e.equipment === "bar")).toBe(allowBar);
  }
});

test.each([
  ["Chin-Up (Bodyweight)", "Pull-Up"],
  ["Pull-ups", "Pull-ups (overhand grip)"],
])("legacy grip labels %s and %s follow their exercise IDs", (chinName, pullupName) => {
  const old = { ...lib.get("chin")!, name: chinName };
  const overhand = { ...lib.get("pullup")!, name: pullupName };
  const installed = installedCatalog(lib, [old, overhand]);
  const steps = draft("C", p, installed, settings, []).steps.filter(s => s.exercise === old.id);
  expect(steps[0].name).toBe("Pull-ups (underhand grip)");
  expect(draft("A", p, installed, settings, []).steps.at(-1)).toMatchObject({ exercise: "pullup", name: "Pull-ups" });
  const legacy = steps.map(s => ({ ...s, name: old.name }));
  const state = empty();
  state.active = start("Arnold", legacy, 0, 0, null, null);
  state.history = [completed(legacy, null)];
  state.history[0].records[0].name = "My bar exercise";
  updateSessionNames(state, lib);
  expect(state.active.steps[0]).toMatchObject({ name: "Pull-ups (underhand grip)", exercise: "chin" });
  expect(state.history[0].steps[0].name).toBe("Pull-ups (underhand grip)");
  expect(state.history[0].records[0].name).toBe("My bar exercise");
  expect(state.history[0].records[1].name).toBe("Pull-ups (underhand grip)");
});
