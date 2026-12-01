import { expect, test } from "vitest";
import exercises from "../public/data/exercises.json";
import programs from "../public/data/programs.json";
import { advanceCircuit, circuitDuration, startCircuit } from "../src/circuit";
import { backup, restore } from "../src/backup";
import { elapsed, togglePause } from "../src/engine";
import { catalog, defaults, empty, type Exercise } from "../src/model";
import { enroll } from "../src/scheduler";
import { draft, fatigue } from "../src/training";

const lib = catalog(exercises as Exercise[]),
  profile = defaults();
const ids = [
  "jumping-jacks",
  "wall-sit",
  "pushup",
  "crunch",
  "step-up",
  "squat",
  "chair-dip",
  "plank",
  "high-knees",
  "forward-lunge",
  "rotation-pushup",
  "side-plank",
];

test.each([
  [1, 480],
  [2, 960],
  [3, 1440],
])("%i rounds finish at exactly %i seconds", (rounds, duration) => {
  const state = empty(),
    s = startCircuit(lib, profile, rounds, [], 0, 0, 1000);
  state.settings = profile;
  state.active = s;
  expect(circuitDuration(rounds)).toBe(duration);
  advanceCircuit(state, s.started + 9999);
  expect(s).toMatchObject({ phase: "rest", cursor: 0, deadline: s.started + 10000, records: [] });
  let rests = 0;
  while (state.active) {
    if (s.phase === "rest") rests++;
    advanceCircuit(state, s.deadline! + 150); // Normal callback jitter.
  }
  expect(rests).toBe(12 * rounds);
  expect(elapsed(s)).toBe(duration);
  expect(s.records.map((r) => r.exercise)).toEqual(
    Array.from({ length: rounds }, () => ids).flat(),
  );
  expect(s.records.every((r) => r.elapsed === 30)).toBe(true);
  expect(s.records.at(-1)).toMatchObject({
    actual: 15,
    eachSide: true,
    rest: 0,
    set: rounds,
  });
  expect(restore(backup(state, lib, programs)).history).toEqual([s]);
});

test("optional phases, paused backups and substitutions across rounds", () => {
  const state = empty(),
    choices = [...ids];
  choices[0] = "march";
  const s = startCircuit(lib, profile, 2, choices, 240, 60, 0);
  state.settings = profile;
  state.active = s;
  expect(s.phase).toBe("warmup");
  advanceCircuit(state, 240000);
  expect(s).toMatchObject({ phase: "rest", cursor: 0, deadline: 250000 });
  expect(
    s.steps.filter((x) => x.original === ids[0]).map((x) => x.exercise),
  ).toEqual(["march", "march"]);
  togglePause(s, 245000);
  advanceCircuit(state, 900000);
  expect(restore(backup(state, lib, programs)).active).toEqual(s);
  togglePause(s, 915000);
  advanceCircuit(state, 920000);
  expect(s).toMatchObject({ phase: "work", cursor: 0, deadline: 950000, records: [] });
  advanceCircuit(state, 950000);
  expect(s.records).toHaveLength(1);
  while (s.phase !== "cooldown") advanceCircuit(state, s.deadline!);
  expect(s.deadline! - s.since).toBe(60000);
  advanceCircuit(state, s.deadline!);
  expect(elapsed(s)).toBe(240 + 960 + 60);
  expect(() => startCircuit(lib, profile, 4, [], 0, 0)).toThrow();
  expect(() =>
    startCircuit(lib, { ...profile, avoid: ["march"] }, 1, choices, 0, 0),
  ).toThrow();
});

test("a late callback starts the next exercise with its full time", () => {
  const state = empty(),
    s = startCircuit(lib, profile, 1, [], 0, 0, 0);
  state.active = s;
  advanceCircuit(state, 10000);
  advanceCircuit(state, 500000);
  expect(s.records).toHaveLength(1);
  expect(s.phase).toBe("work");
  expect(s.deadline).toBe(530000);
});

test("completed circuits preserve Foundation prescriptions, fatigue and calendar slots", () => {
  const state = empty(),
    e = enroll("2026-12-07", 2, 1, [1]);
  state.current = e.id;
  state.enrollments = [e];
  const calendar = structuredClone(e);
  const before = draft("C", programs, lib, profile, []);
  const s = startCircuit(lib, profile, 1, [], 0, 0, Date.now());
  state.active = s;
  while (state.active) advanceCircuit(state, s.deadline!);
  expect(state.history).toEqual([s]);
  expect(state.enrollments).toEqual([calendar]);
  expect(draft("C", programs, lib, profile, state.history)).toEqual(before);
  const hard = {
    ...s,
    kind: undefined,
    records: s.records.map((r) => ({ ...r, rir: 1 })),
  };
  expect(fatigue([hard, hard, s])).toBe(true);
});
