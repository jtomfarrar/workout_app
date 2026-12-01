import { weekdays, type Exercise, type Settings } from "./model";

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
  first: boolean,
  active = false,
) {
  return `<p class="eyebrow">Training profile</p><h1>${first ? "Set up your training" : "Settings"}</h1><form id="settings">
    ${active ? '<fieldset disabled><legend>Training profile · editable after this workout</legend>' : ''}
    ${dayChecks(s.days)}<div class="fields">
    ${input("minutes", "Workout minutes", s.minutes, "number", 'min="5" max="240" required')}
    ${input("start", "Preferred start date", s.start, "date", "required")}
    <label>Experience<select name="experience">${["Beginner", "Returning", "Experienced"].map((x) => opt(x, x, s.experience === x)).join("")}</select></label>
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
export function settingsFrom(f: FormData): Settings {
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
  return {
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
export function libraryView(library: Map<string, Exercise>) {
  return (
    '<p class="eyebrow">Movement reference</p><h1>Exercise library</h1>' +
    [...library.values()]
      .map(
        (e) =>
          `<details><summary>${esc(e.name)}</summary><p>${esc(e.instructions)}</p><small>${esc(e.pattern)} · ${gearNames[e.equipment]} · ${esc(e.range.join("–"))} ${e.type}${e.eachSide ? " per side" : ""} · Alternative: ${esc(library.get(e.alternative)?.name)}</small></details>`,
      )
      .join("")
  );
}
