import { expect, test } from "vitest";
import exercises from "../public/data/exercises.json";
import programs from "../public/data/programs.json";
import { catalog, validatePrograms, type Exercise } from "../src/model";
test("all routines and alternatives reference the validated local library", () => {
  const library = catalog(exercises as Exercise[]);
  expect(validatePrograms(programs, library).bodyweight.exercises).toHaveLength(
    9,
  );
  expect(library.size).toBeGreaterThanOrEqual(30);
});
test("malformed, duplicate and missing exercise definitions are rejected", () => {
  for (const raw of [
    [],
    [{}],
    [...exercises, exercises[0]],
    exercises.slice(1),
  ])
    expect(() => catalog(raw as Exercise[])).toThrow();
});
