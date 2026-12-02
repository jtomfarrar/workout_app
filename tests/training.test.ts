import { expect, test } from "vitest";
import exercises from "../public/data/exercises.json";
import p from "../public/data/programs.json";
import {
  catalog,
  defaults,
  empty,
  upgradePrograms,
  type Exercise,
  type Entry,
  type Template,
} from "../src/model";
import { draft, estimate, recommend, fatigue } from "../src/training";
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
      const count = experience === "Beginner" && group[0].original === "chin" ? 1 : sets;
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
test("every Foundation set uses the shared pace and the exercise's own rest", () => {
  for (const template of ["A", "B", "C"] as const) {
    const steps = draft(template, p, lib, settings, []).steps;
    for (const step of steps) {
      expect(step.pace).toBe(45);
      expect(step.work).toBeGreaterThanOrEqual(45);
      expect(step.rest).toBe(lib.get(step.exercise)!.rest);
    }
  }
});
test("capacity, equipment, exclusions and substitution preserve appropriate targets", () => {
  const s = { ...settings, pull: 0, avoid: ["pushup"] };
  const d = draft("home", p, lib, s, []);
  expect(
    d.steps.some((x) =>
      ["pushup", "chin", "dip", "body-row"].includes(x.exercise),
    ),
  ).toBe(false);
  expect(
    d.steps.some((x) => x.original === "chin" && x.exercise === "db-row"),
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
test("default Foundation sessions have a calculated 25–35 minute duration", () => {
  for (const t of ["A", "B", "C"] as Template[]) {
    const seconds = estimate(draft(t, p, lib, settings, []).steps, p);
    expect(seconds, t + " estimate " + seconds).toBeGreaterThanOrEqual(1500);
    expect(seconds).toBeLessThanOrEqual(2100);
  }
});
