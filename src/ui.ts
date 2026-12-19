import { homeCaps, arnoldLevel, type Programs, weekdays, type Exercise, type Settings } from "./model";

import exerciseMedia from "./data/exercise-media.json";

export const esc = (v: unknown) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export const btn = (id: string, label: string, primary = false) =>
  `<button type="button" data-act="${esc(id)}" class="${primary ? "primary" : ""}">${esc(label)}</button>`;
export const input = (
  name: string,
  label: string,
  value: string | number,
  type = "text",
  attrs = "",
) =>
  `<label>${esc(label)}<input name="${esc(name)}" type="${type}" value="${esc(value)}" ${attrs}></label>`;
export const opt = (value: string, label: string, selected: boolean) =>
  `<option value="${esc(value)}" ${selected ? "selected" : ""}>${esc(label)}</option>`;
export const check = (
  name: string,
  value: string,
  label: string,
  checked: boolean,
) =>
  `<label><input type="checkbox" name="${name}" value="${esc(value)}" ${checked ? "checked" : ""}>${esc(label)}</label>`;
export const dayChecks = (days: number[]) =>
  `<fieldset><legend>Training days</legend><div class="checks">${[1, 2, 3, 4, 5, 6, 0].map((d) => check("days", String(d), weekdays[d], days.includes(d))).join("")}</div></fieldset>`;
export const clock = (seconds: number) =>
  `${Math.floor(Math.max(0, seconds) / 60)}:${String(Math.floor(Math.max(0, seconds) % 60)).padStart(2, "0")}`;
export const gearNames: Record<string, string> = {
  floor: "Bodyweight",
  bar: "Pull-up bar",
  step: "Step platform",
  supports: "Secured, load-rated dip / row supports",
  dumbbell: "Dumbbells",
};
export function settingsForm(
  s: Settings,
  library: Map<string, Exercise>,
  home: Programs["bodyweight"],
  active = false,
) {
  const caps = homeCaps(s);
  const capField = (id: string, label: string) =>
    input("cap-" + id, label, caps[id] ?? "", "number", 'min="1" max="999" placeholder="Automatic"');
  return `<p class="eyebrow">Training profile</p><h1>Settings</h1><form id="settings">
    ${active ? '<fieldset disabled><legend>Training profile · editable after this workout</legend>' : ''}
    <details><summary>Program workout</summary>${dayChecks(s.days)}<div class="fields">
    ${input("minutes", "Preferred workout length (minutes)", s.minutes, "number", 'min="5" max="240" required')}
    ${input("start", "Preferred start date", s.start, "date", "required")}
    </div></details>
    <details><summary>Terminator Home Workout</summary>${check("automaticHome", "yes", "Automatic progression", !!s.automaticHome)}
    <p>Two workouts meeting every target earn more reps. At the rep ceiling, earn another set with about 20% more total reps. An empty cap uses 125% of your starting reps, rounded up.</p>
    <p>Set starting targets below or leave them blank for the experience preset.</p>
    ${home.exercises.map(id => {
      const preset = home.setReps?.[id]?.[arnoldLevel(s.experience)];
      const saved = s.homeTargets?.[id];
      return `<fieldset><legend>${esc(library.get(id)!.name)}</legend><div class="fields">
        ${input("sets-" + id, "Sets", saved?.sets ?? "", "number", `min="1" max="${home.maxSets}" placeholder="${preset?.length ?? 2}"`)}
        ${input("reps-" + id, "Reps per set", saved?.reps ?? "", "number", `min="1" max="999" placeholder="${preset?.[0] ?? ""}"`)}
        ${library.get(id)?.type === "reps" ? capField(id, "Max reps per 45-second set") : ""}
      </div></fieldset>`;
    }).join("")}<details><summary>Rep caps for substitutions</summary><div class="fields">
    ${[...library.values()].filter(e => e.type === "reps" && !home.exercises.includes(e.id))
      .map(e => capField(e.id, e.name + " · max reps per 45-second set")).join("")}</div></details></details>
    <div class="fields"><label>Experience<select name="experience">${["Beginner", "Returning", "Experienced"].map((x) => opt(x, x, s.experience === x)).join("")}</select></label>
    <label>Weight unit<select name="unit">${["lb", "kg"].map((x) => opt(x, x, s.unit === x)).join("")}</select></label>
    ${input("weights", "Available weights per dumbbell", s.weights.join(", "), "text", 'placeholder="e.g. 5, 10, 15"')}
    ${input("pull", "Comfortable pull-ups (optional)", s.pull ?? "", "number", 'min="0" max="999"')}
    ${input("push", "Comfortable push-ups (optional)", s.push ?? "", "number", 'min="0" max="999"')}</div>
    <fieldset><legend>Available equipment</legend><div class="checks">${["bar", "step", "supports"].map((k) => check("gear", k, gearNames[k], s.gear.includes(k))).join("")}</div></fieldset>
    <details><summary>Exercises to avoid</summary><div class="checks">${[...library.values()].map((e) => check("avoid", e.id, e.name, s.avoid.includes(e.id))).join("")}</div></details>
    ${active ? '</fieldset>' : ''}
    <fieldset><legend>Workout audio</legend><div class="checks">${check("speech", "yes", "Spoken instructions", s.speech)}${check("sound", "yes", "Countdown sounds", s.sound)}</div>
    <div class="actions">${btn("test-tone","Test beep")}${btn("test-voice","Test voice")}</div><small id="audio-test" role="status">Try a sample, then save the sounds you want during workouts.</small></fieldset>
    <div class="checks">${check("reminders", "yes", "Backup reminders", s.reminders)}</div>
    <button class="primary">Save settings</button></form>`;
}
export function settingsFrom(f: FormData, home: Programs["bodyweight"]): Settings {
  const values = (k: string) => f.getAll(k).map(String);
  const days = values("days").map(Number);
  if (!days.length) throw Error("Choose at least one training day.");
  const weights = [
    ...new Set(
      String(f.get("weights"))
        .trim()
        .split(/[,\s]+/)
        .filter(Boolean)
        .map(Number),
    ),
  ].sort((a, b) => a - b);
  if (weights.some((w) => !Number.isFinite(w) || w <= 0))
    throw Error("Enter positive dumbbell weights separated by commas.");
  const homeTargets: Settings["homeTargets"] = {};
  for (const id of home.exercises) {
    const sets = f.get("sets-" + id), reps = f.get("reps-" + id);
    if (sets || reps) homeTargets[id] = { sets: sets ? Number(sets) : undefined, reps: reps ? Number(reps) : undefined };
  }
  const homeRepCaps: Record<string, number> = {};
  for (const [name, value] of f) {
    if (!name.startsWith("cap-") || !value) continue;
    const cap = Number(value);
    if (!Number.isInteger(cap) || cap < 1 || cap > 999) throw Error("Choose a rep cap between 1 and 999.");
    homeRepCaps[name.slice(4)] = cap;
  }
  return {
    automaticHome: f.has("automaticHome"),
    homeRepCaps,
    homeTargets,
    days,
    weights,
    gear: ["floor", ...values("gear"), ...(weights.length ? ["dumbbell"] : [])],
    minutes: Number(f.get("minutes")),
    unit: f.get("unit") === "kg" ? "kg" : "lb",
    experience: String(f.get("experience")),
    start: String(f.get("start")),
    pull: f.get("pull") ? Number(f.get("pull")) : null,
    push: f.get("push") ? Number(f.get("push")) : null,
    avoid: values("avoid"),
    speech: f.has("speech"),
    sound: f.has("sound"),
    reminders: f.has("reminders"),
  };
}
interface ExerciseMedia {
  art?: string;
  caption?: string;
  credit?: { label: string; url: string };
  video?: string;
  variationVideo?: string;
}
const mediaById = new Map<string, ExerciseMedia>(Object.entries(exerciseMedia));

function youtubeLink(id: string, label: string) {
  return `<a href="https://www.youtube.com/watch?v=${esc(id)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
}

export function exerciseDemo(id: string, name: string, timerRunning = false) {
  const media = mediaById.get(id);
  if (!media) return "";
  const credit = media.credit
    ? `<a href="${esc(media.credit.url)}" target="_blank" rel="noopener noreferrer">${esc(media.credit.label)}</a>`
    : "";
  const caption = [esc(media.caption), credit].filter(Boolean).join(" ");
  const picture = media.art
    ? `<figure class="exercise-art"><img src="./exercises/${esc(id)}.png" alt="${esc(name)} form demonstration" width="640" height="300" loading="lazy">
       ${caption ? `<figcaption>${caption}</figcaption>` : ""}</figure>`
    : "";
  const video = !media.video ? "" : timerRunning
    ? btn("pause", "Pause for video")
    : youtubeLink(media.video, "Watch on YouTube");
  const variation = media.variationVideo && !timerRunning
    ? `<div>${youtubeLink(media.variationVideo, "Watch variation on YouTube")}</div>`
    : "";
  return `<div class="exercise-demo">${picture}${video}${variation}</div>`;
}
export function libraryView(library: Map<string, Exercise>) {
  return (
    '<p class="eyebrow">Movement reference</p><h1>Exercise library</h1>' +
    [...library.values()]
      .map(
        (e) =>
          `<details><summary>${esc(e.name)}</summary><p>${esc(e.instructions)}</p>${exerciseDemo(e.id, e.name)}<small>${esc(e.pattern)} · ${gearNames[e.equipment]} · ${esc(e.range.join("–"))} ${e.type}${e.eachSide ? " per side" : ""} · Alternative: ${esc(library.get(e.alternative)?.name)}</small></details>`,
      )
      .join("") +
    '<p><small>Line drawings adapted from <a href="https://github.com/everkinetic/data">Everkinetic by Greg Priday</a> and <a href="https://github.com/AlexMollard/Open-Exercise-Art">Open Exercise Art by Alex Mollard</a>. Cropped, recolored and arranged under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.</small></p>'
  );
}
