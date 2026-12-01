import { expect, test } from "vitest";
import {
  start,
  beginWork,
  record,
  togglePause,
  remaining,
  finish,
  adjustRest,
  previous,
  elapsed,
} from "../src/engine";
import { empty, type Step } from "../src/model";
const step: Step = {
  slot: 0,
  original: "pushup",
  exercise: "pushup",
  name: "Push Up",
  set: 1,
  sets: 2,
  target: 8,
  type: "reps",
  weight: 0,
  load: "bodyweight",
  unit: "lb",
  eachSide: false,
  pace: 60,
  rest: 30,
  work: 60,
  reason: "Initial",
};
const values = { actual: 7, weight: 0, rir: null, pain: false, skipped: false };
test("wall-clock changes never produce negative elapsed time or credit unperformed reps", () => {
  const s = start("Home", [step], 240, 60, null, null, 10000);
  beginWork(s, 11000);
  expect(remaining(s, 0)).toBe(60);
  expect(elapsed(s, 0)).toBe(0);
  expect(remaining(s, 9999999)).toBe(0);
  expect(s.phase).toBe("work");
  expect(s.cursor).toBe(0);
});
test("unilateral timed holds use a separate duration target and recorded actual", () => {
  const hold: Step = {
    ...step,
    type: "seconds",
    target: 15,
    eachSide: true,
    pace: 0,
    work: 30,
  };
  const s = start("Timed", [hold], 0, 0, null, null, 0);
  beginWork(s, 1000);
  expect(remaining(s, 2000)).toBe(29);
  record(s, 0, { ...values, actual: 12 }, 26000);
  expect(s.records[0]).toMatchObject({
    target: 15,
    actual: 12,
    elapsed: 25,
    type: "seconds",
    eachSide: true,
  });
});
test("pacing expiry waits, replay is idempotent, reload and pause preserve rest", () => {
  let s = start("Home", [step, { ...step, set: 2 }], 240, 60, null, null, 0);
  beginWork(s, 1000);
  s = JSON.parse(JSON.stringify(s));
  expect(remaining(s, 62000)).toBe(0);
  expect(s.records).toHaveLength(0);
  record(s, 0, values, 63000);
  record(s, 0, values, 64000);
  s = JSON.parse(JSON.stringify(s));
  expect(remaining(s, 73000)).toBe(20);
  togglePause(s, 73000);
  expect(remaining(s, 99000)).toBe(20);
  togglePause(s, 100000);
  adjustRest(s, 15, 100000);
  expect(remaining(s, 101000)).toBe(34);
  beginWork(s, 101000);
  record(s, 1, values, 104000);
  expect(s.phase).toBe("cooldown");
  previous(s, 105000);
  expect(s.records).toHaveLength(1);
  record(s, 1, values, 106000);
  const state = empty();
  state.active = s;
  finish(state, "Done", 110000);
  finish(state, "", 111000);
  expect(state.history).toHaveLength(1);
  expect(state.history[0].records).toHaveLength(2);
});
