import { expect, test } from "vitest";
import exercises from "../public/data/exercises.json";
import p from "../public/data/programs.json";
import {
  catalog,
  defaults,
  empty,
  type Exercise,
  type Entry,
  type Template,
} from "../src/model";
import { draft, estimate, recommend, fatigue } from "../src/training";
import { day, enroll, reschedule, changeDays } from "../src/scheduler";
import { start, beginWork, record, finish } from "../src/engine";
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
  expect(row.work).toBe(row.target * 3 * 2);
  expect(estimate([row], p)).toBe(
    p.warmup + p.cooldown + row.work + p.transition + p.adjustment,
  );
  const short = draft("home", p, lib, { ...settings, minutes: 10 }, []);
  expect(short.steps).toHaveLength(9);
  expect(estimate(short.steps, p)).toBeGreaterThan(600);
  const home = draft("home", p, lib, settings, []);
  expect(estimate(home.steps, p)).toBeLessThanOrEqual(1800);
  expect(home.steps.every((s) => s.pace === 60 && s.rest === 30)).toBe(true);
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
test("default Foundation sessions have a calculated 25–35 minute duration", () => {
  for (const t of ["A", "B", "C"] as Template[]) {
    const seconds = estimate(draft(t, p, lib, settings, []).steps, p);
    expect(seconds, t + " estimate " + seconds).toBeGreaterThanOrEqual(1500);
    expect(seconds).toBeLessThanOrEqual(2100);
  }
});
