import {
  arnoldLevel,
  dateKey,
  weekdays,
  type Enrollment,
  type Programs,
  type Session,
  type Settings,
  type Slot,
  type State,
  type Template,
} from "./model";
import { addDays, day, enroll } from "./scheduler";
import {
  alternatives,
  playerAlternatives,
  draft,
  estimate,
  fatigue,
  type Library,
  type Override,
} from "./training";
import { btn, check, clock, exerciseDemo, dayChecks, esc, input, opt } from "./ui";
import { elapsed, remaining } from "./engine";
import { circuit, circuitDuration } from "./circuit";

export const current = (s: State) =>
  s.enrollments.find((e) => e.id === s.current);
export const nextSlot = (e?: Enrollment) =>
  e?.slots.find((slot) => !slot.session);
export const label = (t: Template | "home", p: Programs) =>
  t === "home" ? p.bodyweight.name : "Foundation " + t;
const title = (k: string, t: string) =>
  `<p class="eyebrow">${esc(k)}</p><h1>${esc(t)}</h1>`;
export function todayView(s: State, p: Programs, lib: Library) {
  const e = current(s),
    next = nextSlot(e),
    settings = s.settings!;
  let html = title("Training log", "Today");
  const resume = s.active
    ? `<h3>Workout in progress</h3><p>${esc(s.active.title)} · ${s.active.records.length} sets recorded</p>${btn("resume", "Resume workout", true)}`
    : "";
  html += '<section aria-labelledby="program-heading"><h2 id="program-heading">Program workout</h2>';
  if (s.active?.enrollment) html += resume;
  if (e && next) {
    const d = draft(next.template, p, lib, settings, s.history);
    html += `<p class="eyebrow">Week ${Math.floor(next.index / e.frequency) + 1} of ${e.weeks} · ${esc(next.date)}</p>
      <h3>${label(next.template, p)}</h3><p>${clock(estimate(d.steps, p))} estimated · ${d.steps.length} sets</p>
      <p>${d.steps
        .filter((x) => x.set === 1)
        .map((x) => esc(x.name))
        .join(" · ")}</p>
      ${!s.active ? btn("preview:scheduled", "Start workout", true) : ""}`;
  } else
    html += `<p>${e ? "Program finished" : "Foundation program"}</p>${btn("enroll", "Choose a program schedule", !s.active)}`;
  if (e)
    html += `<p>${e.slots.filter((x) => x.session && !s.history.find((h) => h.id === x.session)?.partial).length} workouts completed · ${e.days.map((x) => weekdays[x]).join(" / ")}</p>`;
  html += `</section><section aria-labelledby="standalone-heading"><h2 id="standalone-heading">Standalone workouts</h2>
    ${s.active && !s.active.enrollment ? resume : ""}
    <h3>${s.active ? "Terminator Home Workout" : btn("preview:home", "Terminator Home Workout")}</h3><p>Paced strength sets</p>
    <h3>${s.active ? esc(circuit.title) : btn("preview:circuit", circuit.title)}</h3><p>${clock(circuitDuration(1))} · 12 timed exercises · 1–3 rounds</p></section>`;
  if (
    settings.reminders &&
    s.history.length &&
    Date.now() - s.lastBackup > 30 * 86400000
  )
    html += '<p class="note">Back up your training log in Settings.</p>';
  return html;
}
export function enrollmentForm(s: Settings) {
  return (
    title("Foundation", "New program") +
    `<form id="enroll"><div class="fields">
    ${input("weeks", "Program weeks", 12, "number", 'min="1" max="260" required')}
    ${input("frequency", "Sessions per week", s.days.length, "number", 'min="1" max="7" required')}
    ${input("start", "Start date", s.start < dateKey() ? dateKey() : s.start, "date", "required")}</div>${dayChecks(s.days)}
    <div class="checks">${check("adjacent", "yes", "Allow consecutive training days", false)}</div>
    <p id="schedule-preview" class="note" aria-live="polite"></p><button class="primary">Enroll in Foundation</button></form>`
  );
}
export function formEnrollment(f: FormData) {
  const e = enroll(
    String(f.get("start")),
    Number(f.get("weeks")),
    Number(f.get("frequency")),
    f.getAll("days").map(Number),
  );
  return e;
}
export function planView(
  s: State,
  offset: string,
  monthly: boolean,
  selected: string,
  p: Programs,
  lib: Library,
  viewId: string,
) {
  const e = s.enrollments.find((item) => item.id === viewId) ?? current(s);
  if (!e)
    return (
      title("Training plan", "Foundation") +
      btn("enroll", "Create a program", true)
    );
  const start = monthly
    ? offset.slice(0, 8) + "01"
    : addDays(offset, -((day(offset).getDay() + 6) % 7));
  const blanks = monthly ? (day(start).getDay() + 6) % 7 : 0;
  const length = monthly
    ? new Date(day(start).getFullYear(), day(start).getMonth() + 1, 0).getDate()
    : 7;
  const byDate = new Map(e.slots.map((x) => [x.date, x]));
  const status = (x: Slot) =>
    x.session
      ? s.history.find((h) => h.id === x.session)?.partial
        ? "Partial"
        : "Completed"
      : x.date < dateKey()
        ? "Missed"
        : x.date !== x.original
          ? "Rescheduled"
          : "Scheduled";
  const slot = byDate.get(selected);
  const selectedDraft = slot
    ? draft(slot.template, p, lib, s.settings!, s.history)
    : null;
  return (
    title("Training plan", "Foundation") +
    `<p>${e.weeks} weeks · ${e.frequency} sessions per week · ${e.slots.length} workouts</p>
  ${s.enrollments.length > 1 ? `<label>Enrollment<select id="view-enrollment">${s.enrollments.map((item, i) => opt(item.id, "Program " + (i + 1) + " · " + item.start + (item.id === s.current ? " · Active" : ""), item.id === e.id)).join("")}</select></label>` : ""}
  <div class="actions">${btn("cal:prev", "Previous")}${btn("cal:next", "Next")}${btn("cal:mode", monthly ? "Week view" : "Month view")}${btn("cal:today", "Go to today")}</div>
  <h2>${esc(day(start).toLocaleDateString(undefined, { month: "long", year: "numeric" }))}</h2><div class="calendar">
  ${[1, 2, 3, 4, 5, 6, 0].map((d) => "<strong>" + weekdays[d] + "</strong>").join("")}${"<span></span>".repeat(blanks)}
  ${Array.from({ length }, (_, i) => {
    const d = addDays(start, i),
      x = byDate.get(d);
    return `<button data-act="date:${d}" class="${x ? "scheduled" : ""}" aria-label="${d} ${x ? status(x) : "Rest day"}">${Number(d.slice(-2))}<small>${x ? x.template : "–"}</small></button>`;
  }).join("")}</div>
  <section><h3>${esc(selected)} · ${slot ? status(slot) : "Rest day"}</h3>${slot ? `<p>Workout ${slot.index + 1} · Foundation ${slot.template}</p>` : ""}
  ${
    slot?.session
      ? summaryForSlot(s, slot)
      : selectedDraft
        ? `<p>${clock(estimate(selectedDraft.steps, p))} estimated · ${selectedDraft.steps
            .filter((x) => x.set === 1)
            .map((x) => esc(x.name))
            .join(" · ")}</p>`
        : ""
  }
  ${slot && !slot.session && e.id === s.current ? `<form id="move"><input type="hidden" name="index" value="${slot.index}">${input("date", "Move workout to", slot.date, "date", "required")}<div class="checks">${check("adjacent", "yes", "Allow consecutive days", false)}</div><button>Move workout</button></form>` : ""}</section>
  ${e.id === s.current ? `<details><summary>Change future training days</summary><form id="days">${dayChecks(e.days)}<div class="checks">${check("adjacent", "yes", "Allow consecutive days", false)}</div><button>Save training days</button></form></details>` : ""}
  <details><summary>All ${e.slots.length} workouts</summary>${e.slots.map((x) => `<p><button data-act="date:${x.date}">${x.date} · ${x.template} · ${status(x)}</button></p>`).join("")}</details>
  ${btn("enroll", "Start a new enrollment")}`
  );
}
function summaryForSlot(s: State, slot: Slot) {
  const session = s.history.find((h) => h.id === slot.session);
  if (!session) return "";
  return `<p>${session.records.filter((r) => !r.skipped).length} completed sets · ${clock(elapsed(session))} elapsed</p>`;
}
export function previewView(
  t: Template | "home",
  s: State,
  p: Programs,
  lib: Library,
  overrides: Record<number, Override>,
) {
  const { steps, missing } = draft(
    t,
    p,
    lib,
    s.settings!,
    s.history,
    overrides,
  );
  const seconds = estimate(steps, p),
    budget = s.settings!.minutes;
  const recent = t === "home" && !s.settings!.automaticHome ? s.history
    : s.history.filter(h => (h.enrollment === null) === (t === "home"));
  return (
    title("Workout preview", label(t, p)) +
    `<p class="target">${clock(seconds)} estimated</p><p>${steps.length} sets · ${budget}-minute preference · warm-up and cooldown included</p>
  ${t === "home" && seconds > budget * 60 ? '<p class="note">This selection exceeds your time budget. Adjust sets or finish early.</p>' : ""}
  ${missing.length ? `<p class="note">Omitted because no available alternative fits: ${missing.map(esc).join(", ")}.</p>` : ""}
  ${fatigue(recent) ? '<p class="note">Several recent movements felt unusually hard. Consider reducing sets for this session.</p>' : ""}
  ${btn("start", "Begin workout", true)}
  ${t === "home" ? `<p>${s.settings!.automaticHome ? "Automatic progression" : arnoldLevel(s.settings!.experience) + " set targets"} for this adaptation of Arnold Schwarzenegger’s <a href="https://www.schwarzenegger.com/fitness/post/stay-fit-stay-at-home" target="_blank" rel="noopener noreferrer">Stay Fit, Stay at Home</a>. Adjust sets or reps below to fit your session.</p>
  <details id="arnold-photos"><summary>Arnold’s exercise photos (online)</summary>
  <iframe title="Arnold’s exercise photo gallery" data-src="https://imgur.com/a/yYmEOnO/embed?pub=true&amp;context=false&amp;analytics=false" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-popups"></iframe>
  <a href="https://imgur.com/gallery/yYmEOnO" target="_blank" rel="noopener noreferrer">Open the gallery on Imgur</a></details>` : ""}
  ${steps
    .filter((x) => x.set === 1)
    .map((x) => {
      const e = lib.get(x.exercise)!,
        orig = lib.get(x.original)!;
      const autoReps = t === "home" && e.type === "reps" && (s.settings!.automaticHome || (e.id === orig.id && !!p.bodyweight.setReps?.[e.id]));
      const targets = steps.filter(step => step.slot === x.slot).map(step => step.target);
      const prescription = autoReps
        ? `${targets.reduce((sum, reps) => sum + reps, 0)} reps total · ${targets.join(" + ")}${x.eachSide ? " per side" : ""}`
        : `${x.sets} × ${x.target} ${x.type}${x.eachSide ? " per side" : ""}`;
      return `<section><h3>${esc(x.name)}</h3>${e.id !== orig.id ? `<p>Replacing ${esc(orig.name)}${orig.pattern !== e.pattern ? " with a different movement pattern" : ""}.</p>` : ""}
    <p>${prescription}${x.load === "bodyweight" ? "" : ` · ${x.weight} ${x.unit} per dumbbell`} · ${x.pace ? clock(x.work) + " set timer · " : ""}${x.rest}s rest</p><small>${esc(x.reason)}</small>
    <details><summary>Adjust ${esc(x.name)}</summary><form class="override" data-slot="${x.slot}">
    <label>Exercise<select name="exercise">${alternatives(
      x.original,
      lib,
      s.settings!,
    )
      .map((a) => opt(a.id, a.name, a.id === e.id))
      .join("")}</select></label>
    <div class="fields">${input("sets", "Sets", x.sets, "number", 'min="1" max="5" required')}${input("target", autoReps ? "Override reps per set" : "Target " + x.type, autoReps ? overrides[x.slot]?.target ?? "" : x.target, "number", autoReps ? 'min="1" max="999" placeholder="Automatic"' : 'min="1" max="999" required')}
    ${x.load !== "bodyweight" ? `<label>Weight per dumbbell<select name="weight">${s.settings!.weights.map((w) => opt(String(w), w + " " + x.unit, w === x.weight)).join("")}</select></label>` : ""}</div><button>Apply adjustment</button></form></details></section>`;
    })
    .join("")}`
  );
}
export function player(
  s: Session,
  lib: Library,
  settings: Settings,
  p: Programs,
) {
  const step = s.steps[s.cursor],
    work = s.phase === "work",
    paused = s.paused !== null,
    rest = s.phase === "rest";
  const heading = work
    ? step.name
    : rest
      ? "Rest"
      : s.phase === "warmup"
        ? "Warm-up"
        : "Cooldown";
  const confirming = rest && s.pendingRepSeconds !== undefined;
  const next = s.steps[work || confirming ? s.cursor + 1 : s.cursor];
  const pending = s.steps.slice(s.cursor + (confirming ? 1 : 0));
  let expected = estimate(pending, p) - p.warmup;
  if (s.phase === "warmup" || rest) expected += remaining(s);
  if (work)
    expected -= Math.min(
      step.work,
      Math.max(0, ((s.paused ?? Date.now()) - s.since) / 1000),
    );
  if (s.phase === "cooldown") expected = remaining(s);
  if (s.enrollment === null)
    return arnoldPlayer(s, lib, settings, { step, work, paused, rest, heading, confirming, next, expected });
  return (
    title(s.title, heading) +
    `<progress max="${s.steps.length}" value="${s.cursor}"></progress>
    <p>${s.cursor} of ${s.steps.length} sets recorded · <span id="elapsed">${clock(elapsed(s))}</span> elapsed · about ${Math.ceil(expected / 60)} min left</p>
    ${work ? exerciseDemo(step.exercise, step.name, !paused) : ""}
    ${work ? `<p class="target">${step.target} ${step.type}${step.eachSide ? " per side" : ""} · ${step.load === "bodyweight" ? "Bodyweight" : step.weight + " " + step.unit + (step.load === "pair" ? " each" : " · one dumbbell")}</p><p>Set ${step.set} of ${step.sets} · Rest ${step.rest}s</p><p>${esc(lib.get(step.exercise)?.instructions)}</p>` : ""}
    ${s.phase === "warmup" ? "<p>Move easily through arm circles, hip hinges and bodyweight squats.</p>" : ""}
    ${s.phase === "cooldown" ? "<p>Ease out of the session with comfortable movement and breathing.</p>" : ""}
    ${s.deadline !== null ? `<div class="timer" id="count">${clock(remaining(s))}</div><p id="timer-label">${paused ? "Paused" : work && step.type === "reps" ? "Until rest" : confirming && remaining(s) === 0 ? "Rest finished. Confirm your reps to continue." : "Time remaining"}</p>` : ""}
    ${
      !paused && (confirming || (work && step.type === "seconds"))
        ? `<form id="record" data-cursor="${s.cursor}">${confirming ? `<h2>${esc(step.name)} · Set ${step.set}</h2>` : ""}<div class="fields">${input("actual", step.type === "reps" ? "Actual reps" : "Seconds held per side", step.target, "number", 'min="0" max="9999" required')}
    ${step.load !== "bodyweight" ? `<label>Actual weight per dumbbell<select name="weight">${settings.weights.map((w) => opt(String(w), w + " " + step.unit, w === step.weight)).join("")}</select></label>` : ""}
    </div><${step.set === step.sets ? "fieldset" : "details"}>${step.set === step.sets ? "<legend>Set feedback (optional)</legend>" : "<summary>Set feedback (optional)</summary>"}
    <label>Reps in reserve<select name="rir"><option value="">Unrated</option>${[0, 1, 2, 3, 4, 5].map((x) => opt(String(x), String(x), false)).join("")}</select></label>
    <div class="checks">${check("pain", "yes", "Pain or unusual discomfort", false)}</div></${step.set === step.sets ? "fieldset" : "details"}>
    ${confirming && s.enrollment === null ? "<p>Reps save automatically when rest ends.</p>" : ""}
    <button class="primary">${confirming ? "Confirm reps" : "Complete set"}</button></form>`
        : ""
    }
    ${!paused && work && step.type === "reps" ? btn("rep-rest", "Finish set early", true) : ""}
    ${!paused && !confirming && ["warmup", "rest"].includes(s.phase) ? btn("work", rest ? "End rest" : "Finish warm-up", true) : ""}
    ${s.phase === "cooldown" && !paused ? `<form id="finish"><label>Workout notes<textarea name="notes"></textarea></label><button class="primary">Finish workout</button></form>` : ""}
    <div class="actions">${btn("pause", paused ? "Resume" : "Pause")}${!paused && work ? btn("skip", "Skip set") : ""}${rest ? btn("less", "−15s rest") + btn("more", "+15s rest") : ""}
    ${s.records.length && !paused ? btn("previous", "Previous set") : ""}</div>
    ${next ? `<p>Up next · ${esc(next.name)} · Set ${next.set}</p>` : ""}
    ${
      work && !paused
        ? `<details><summary>Substitute exercise</summary><form id="sub"><label>Alternative<select name="exercise">
    ${playerAlternatives(s, lib, settings)
      .filter((x) => x.id !== step.exercise)
      .map((e) => opt(e.id, e.name, false))
      .join(
        "",
      )}</select></label><button>Substitute remaining sets</button></form></details>`
        : ""
    }
    ${btn("end", "End workout early")}`
  );
}

// The standalone (Arnold) player keeps the timer and controls at the top, and
// the main controls in the same place whether the workout is running or paused.
// Logging reps is optional: whatever is displayed when rest ends is saved, and a
// blank or invalid entry falls back to the target.
function arnoldPlayer(
  s: Session,
  lib: Library,
  settings: Settings,
  v: {
    step: Session["steps"][number];
    work: boolean;
    paused: boolean;
    rest: boolean;
    heading: string;
    confirming: boolean;
    next?: Session["steps"][number];
    expected: number;
  },
) {
  const { step, work, paused, rest, heading, confirming, next, expected } = v;
  const off = paused ? " disabled" : "";
  const primary = (html: string) => html.replace("<button", `<button${off}`);
  const form = (submit: string) =>
    primary(`<button class="primary" form="record" name="${submit === "End rest" ? "end" : "complete"}">${submit}</button>`);
  const action =
    work && step.type === "reps"
      ? primary(btn("rep-rest", "Finish set early", true))
      : work
        ? form("Complete set")
        : confirming
          ? form("End rest")
          : rest
            ? primary(btn("work", "End rest", true))
            : s.phase === "warmup"
              ? primary(btn("work", "Finish warm-up", true))
              : "";
  const timer =
    s.deadline !== null
      ? `<div class="timer" id="count">${clock(remaining(s))}</div><p id="timer-label">${paused ? "Paused" : work && step.type === "reps" ? "Until rest" : "Time remaining"}</p>`
      : "";
  const controls =
    s.phase === "cooldown"
      ? ""
      : `<div class="controls">${btn("pause", paused ? "Resume" : "Pause", true)}${action}</div>`;
  const extraFor = work || confirming ? step : rest ? s.steps[s.cursor - 1] : undefined;
  const logged = confirming || (work && step.type === "seconds");
  const recordForm = logged
    ? `<form id="record" data-cursor="${s.cursor}" novalidate>${confirming ? `<h2>${esc(step.name)} · Set ${step.set}</h2>` : ""}<div class="fields">${input("actual", step.type === "reps" ? "Reps done (optional)" : "Seconds held per side", step.target, "number", 'min="0" max="9999" inputmode="numeric"')}
    ${step.load !== "bodyweight" ? `<label>Actual weight per dumbbell<select name="weight">${settings.weights.map((w) => opt(String(w), w + " " + step.unit, w === step.weight)).join("")}</select></label>` : ""}
    </div><details><summary>Set feedback (optional)</summary>
    <label>Reps in reserve<select name="rir"><option value="">Unrated</option>${[0, 1, 2, 3, 4, 5].map((x) => opt(String(x), String(x), false)).join("")}</select></label>
    <div class="checks">${check("pain", "yes", "Pain or unusual discomfort", false)}</div></details>
    ${confirming ? "<small>The target is saved unless you change it.</small>" : ""}</form>`
    : "";
  return (
    title(s.title, heading) +
    (work
      ? `<p class="target">${step.target} ${step.type}${step.eachSide ? " per side" : ""} · ${step.load === "bodyweight" ? "Bodyweight" : step.weight + " " + step.unit + (step.load === "pair" ? " each" : " · one dumbbell")}</p><p>Set ${step.set} of ${step.sets} · Rest ${step.rest}s</p>`
      : "") +
    timer +
    controls +
    (work ? exerciseDemo(step.exercise, step.name, !paused) + `<p>${esc(lib.get(step.exercise)?.instructions)}</p>` : "") +
    (s.phase === "warmup" ? "<p>Move easily through arm circles, hip hinges and bodyweight squats.</p>" : "") +
    (s.phase === "cooldown"
      ? `<p>Ease out of the session with comfortable movement and breathing.</p><form id="finish"><label>Workout notes<textarea name="notes"></textarea></label><button class="primary"${off}>Finish workout</button></form>`
      : "") +
    recordForm +
    `<div class="actions">${extraFor ? primary(btn("extra", "Extra set · " + extraFor.name)) : ""}${s.records.length ? primary(btn("previous", "Previous set")) : ""}</div>` +
    (next ? `<p>Up next · ${esc(next.name)} · Set ${next.set}</p>` : "") +
    `<progress max="${s.steps.length}" value="${s.cursor}"></progress>
    <p>${s.cursor} of ${s.steps.length} sets recorded · <span id="elapsed">${clock(elapsed(s))}</span> elapsed · about ${Math.ceil(expected / 60)} min left</p>` +
    (work && !paused
      ? `<details><summary>Substitute exercise</summary><form id="sub"><label>Alternative<select name="exercise">
    ${playerAlternatives(s, lib, settings)
      .filter((x) => x.id !== step.exercise)
      .map((e) => opt(e.id, e.name, false))
      .join("")}</select></label><button>Substitute remaining sets</button></form></details>`
      : "") +
    btn("end", "End workout early")
  );
}
