import { circuit, circuitDuration, stationOptions } from "./circuit";
import { elapsed, remaining } from "./engine";
import type { Programs, Session, Settings } from "./model";
import type { Library } from "./training";
import { btn, check, clock, exerciseDemo, esc, opt } from "./ui";

export function circuitPreview(lib: Library, settings: Settings, p: Programs) {
  const choices = circuit.stations.map((_, slot) =>
    stationOptions(slot, lib, settings),
  );
  const blocked = choices.some((options) => !options.length);
  const rows = circuit.stations.map((station, slot) => {
    const options = choices[slot];
    return `<li><label>${esc(station.name)}<select name="station" required>
      ${options.map((e) => opt(e.id, e.id === station.id ? station.name : e.name, false)).join("")}
      </select></label><small>${esc(options[0]?.instructions ?? "No available movement. Review exercises to avoid in Settings.")}</small></li>`;
  });
  return `<p class="eyebrow">Standalone workout</p><h1>${circuit.title}</h1>
    <p>Take 10 seconds to get ready before the first exercise. Work for 30 seconds per exercise and rest for 10 seconds between exercises. Switch sides halfway through the side plank.</p>
    <form id="circuit"><label>Rounds<select name="rounds">${[1, 2, 3]
      .map((n) =>
        opt(
          String(n),
          n +
            (n === 1 ? " round" : " rounds") +
            " · " +
            clock(circuitDuration(n)),
          n === 1,
        ),
      )
      .join("")}</select></label>
    <fieldset><legend>Optional additions</legend>
    ${check("warmup", "yes", "Warm-up · " + clock(p.warmup), false)}
    ${check("cooldown", "yes", "Cooldown · " + clock(p.cooldown), false)}</fieldset>
    <p>Planned time · <output id="circuit-duration">${clock(circuitDuration(1))}</output></p>
    <details ${blocked ? "open" : ""}><summary>Exercises and substitutions</summary>
    <p>Use a stable platform rated for step-ups and a secured chair or bench for dips. Any substitutions apply to every round.</p>
    <ol>${rows.join("")}</ol></details><button class="primary" ${blocked ? "disabled" : ""}>Start circuit</button></form>`;
}

export function circuitPlayer(s: Session, lib: Library) {
  const step = s.steps[s.cursor],
    work = s.phase === "work",
    rest = s.phase === "rest";
  const heading = work
    ? step.name
    : rest
      ? "Rest"
      : s.phase === "warmup"
        ? "Warm-up"
        : "Cooldown";
  const next = s.steps[work ? s.cursor + 1 : s.cursor];
  return `<p class="eyebrow">${esc(s.title)}</p><h1>${esc(heading)}</h1>
    ${step ? `<p>Round ${step.set} of ${step.sets} · Exercise ${step.slot + 1} of ${circuit.stations.length}</p>` : ""}
    <div class="timer" id="count">${clock(remaining(s))}</div>
    <p id="timer-label">${
      s.paused !== null
        ? "Paused"
        : work && step.eachSide
          ? remaining(s) > step.target
            ? "First side"
            : "Second side"
          : "Time remaining"
    }</p>
    ${work ? exerciseDemo(step.exercise, step.name, s.paused === null) : ""}
    ${work ? `<p>${esc(lib.get(step.exercise)?.instructions)}</p>` : ""}
    ${s.phase === "warmup" ? "<p>Move easily through arm circles, hip hinges and bodyweight squats.</p>" : ""}
    ${s.phase === "cooldown" ? "<p>Slow to an easy walk and let your breathing settle.</p>" : ""}
    ${next ? `<p>Up next · ${esc(next.name)}</p>` : ""}
    <p>${s.cursor} of ${s.steps.length} intervals completed · <span id="elapsed">${clock(elapsed(s))}</span> elapsed</p>
    <div class="actions">${btn("pause", s.paused !== null ? "Resume" : "Pause")}${btn("end", "End workout early")}</div>`;
}
