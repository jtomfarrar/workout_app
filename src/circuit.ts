import definition from "./data/seven-minute.json";
import { beginWork, enter, finish, record, start } from "./engine";
import type { Session, Settings, State, Step } from "./model";
import { allowed, alternatives, type Library } from "./training";

export const circuit = definition;

export function circuitDuration(rounds: number) {
  const count = rounds * circuit.stations.length;
  return count * (circuit.rest + circuit.work);
}

export function stationOptions(slot: number, lib: Library, settings: Settings) {
  const station = circuit.stations[slot];
  const ids = new Set([
    station.id,
    station.alternative,
    ...alternatives(station.id, lib, settings).map((e) => e.id),
  ]);
  return [...ids]
    .map((id) => lib.get(id)!)
    .filter((e) => e.load === "bodyweight" && allowed(e, settings));
}

export function startCircuit(
  lib: Library,
  settings: Settings,
  rounds: number,
  choices: string[],
  warmup: number,
  cooldown: number,
  now = Date.now(),
) {
  if (![1, 2, 3].includes(rounds))
    throw Error("Choose one, two or three rounds.");
  const stations = circuit.stations.map((station, slot) => {
    const options = stationOptions(slot, lib, settings);
    const e =
      choices[slot] === undefined
        ? options[0]
        : options.find((x) => x.id === choices[slot]);
    if (!e)
      throw Error("Choose an available exercise for " + station.name + ".");
    const eachSide = e.type === "seconds" && e.eachSide;
    return {
      slot,
      original: station.id,
      exercise: e.id,
      name: e.id === station.id ? station.name : e.name,
      target: eachSide ? circuit.work / 2 : circuit.work,
      type: "seconds",
      weight: 0,
      load: "bodyweight",
      unit: settings.unit,
      eachSide,
      pace: circuit.work,
      work: circuit.work,
      rest: circuit.rest,
      reason: e.id === station.id ? "" : "Substitution for " + station.name,
    } satisfies Omit<Step, "set" | "sets">;
  });
  const steps = Array.from({ length: rounds }, (_, i) =>
    stations.map((s) => ({ ...s, set: i + 1, sets: rounds })),
  ).flat();
  steps[steps.length - 1].rest = 0;
  const session = start(
    circuit.title,
    steps,
    warmup,
    cooldown,
    null,
    null,
    now,
  );
  session.kind = "seven-minute";
  if (!warmup) enter(session, "rest", circuit.rest, now);
  return session;
}

export function advanceCircuit(state: State, now = Date.now()) {
  const s = state.active;
  if (
    s?.kind !== "seven-minute" ||
    s.paused !== null ||
    s.deadline === null ||
    now < s.deadline
  )
    return;
  if (s.phase === "work") {
    record(
      s,
      s.cursor,
      {
        actual: s.steps[s.cursor].target,
        weight: 0,
        rir: null,
        pain: false,
        skipped: false,
      },
      s.deadline,
    );
  }
  const deadline = s.deadline;
  if (deadline > now) return;
  if (s.phase === "cooldown") finish(state, "", deadline);
  else {
    // Anchor normal ticks to the deadline. After suspension, give the next
    // exercise its full interval instead of logging unseen exercises.
    const nextStart = now - deadline > 1000 ? now : deadline;
    if (s.phase === "warmup") enter(s, "rest", circuit.rest, nextStart);
    else beginWork(s, nextStart);
  }
}

export function circuitAnnouncement(s: Session) {
  const name = s.steps[s.cursor]?.name;
  if (s.phase === "work") return name + ".";
  if (s.phase === "rest") return "Rest. Up next, " + name + ".";
  return s.phase === "warmup"
    ? "Warm-up. First exercise, " + name + "."
    : "Cooldown.";
}
