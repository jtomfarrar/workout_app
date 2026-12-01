import { elapsed } from "./engine";
import { clock, esc, opt } from "./ui";
import { dateKey, type Session, type State } from "./model";
import { addDays, day } from "./scheduler";
export function summary(h: Session) {
  const circuit = h.kind === "seven-minute";
  return `<h3>${esc(h.title)} · ${h.partial ? "Partial" : "Completed"}</h3><p>${dateKey(new Date(h.started))} · ${clock(elapsed(h))} · ${h.records.filter((r) => !r.skipped).length} completed ${circuit ? "intervals" : "sets"}</p>
  ${h.notes ? `<p>${esc(h.notes)}</p>` : ""}<ol>${h.records.map((r) => `<li>${esc(r.name)} · ${circuit ? "Round" : "Set"} ${r.set} · ${r.skipped ? "Skipped" : r.actual + " " + r.type + (r.eachSide ? " per side" : "")}${r.weight ? " · " + r.weight + " " + r.unit + " per dumbbell" : ""}${r.rir !== null ? " · " + r.rir + " RIR" : ""}${r.pain ? " · discomfort flagged" : ""}${r.reason ? `<br><small>${esc(r.reason)}</small>` : ""}</li>`).join("")}</ol>`;
}
export function historyView(s: State, exercise: string) {
  const sessions = [...s.history].reverse(),
    strength = s.history.filter((h) => h.kind !== "seven-minute"),
    names = new Map(
      strength.flatMap((h) =>
        h.records.map((r) => [r.exercise, r.name] as const),
      ),
    );
  const id = names.has(exercise) ? exercise : [...names.keys()][0];
  const points = strength.flatMap((h) => {
    const rows = h.records.filter((r) => r.exercise === id && !r.skipped);
    if (!rows.length) return [];
    const amount = rows.reduce((n, r) => n + (r.actual ?? 0), 0);
    return [
      {
        date: dateKey(new Date(h.started)),
        amount,
        unit: rows[0].type,
        sets: rows.length,
        weight: rows[0].weight,
        weightUnit: rows[0].unit,
        volume: rows.reduce(
          (n, r) =>
            n +
            (r.actual ?? 0) *
              r.weight *
              (r.load === "pair" ? 2 : 1) *
              (r.eachSide ? 2 : 1),
          0,
        ),
      },
    ];
  });
  const max = Math.max(1, ...points.map((p) => p.amount));
  const weekly = new Map<string, { sessions: number; seconds: number }>();
  for (const h of sessions) {
    const date = dateKey(new Date(h.started)),
      monday = addDays(date, -((day(date).getDay() + 6) % 7));
    const total = weekly.get(monday) ?? { sessions: 0, seconds: 0 };
    total.sessions++;
    total.seconds += elapsed(h);
    weekly.set(monday, total);
  }
  return `<p class="eyebrow">Training log</p><h1>History</h1><p>${sessions.length} sessions logged · ${clock(sessions.reduce((n, h) => n + elapsed(h), 0))} total training time</p>
    ${s.enrollments.map((e) => `<p>Foundation · ${esc(e.start)} · ${e.slots.filter((x) => x.session && !s.history.find((h) => h.id === x.session)?.partial).length} completed / ${e.slots.length} scheduled</p>`).join("")}
    ${weekly.size ? `<details><summary>Weekly training</summary>${[...weekly].map(([week, t]) => `<p>Week of ${week} · ${t.sessions} sessions · ${Math.round(t.seconds / 60)} minutes</p>`).join("")}</details>` : ""}
    ${
      points.length
        ? `<section><h2>Exercise progress</h2><label>Exercise<select id="trend">${[...names].map(([key, n]) => opt(key, n, key === id)).join("")}</select></label><p>Total ${esc(points[0].unit)} per session</p>
    <div class="chart" aria-hidden="true">${points
      .slice(-30)
      .map(
        (p) => `<i style="height:${Math.max(2, (p.amount / max) * 100)}%"></i>`,
      )
      .join("")}</div>
    ${points.map((p) => `<p>${p.date} · ${p.sets} sets · ${p.amount} ${p.unit}${p.weight ? " · " + p.weight + " " + p.weightUnit + " per dumbbell" + (p.unit === "reps" ? " · " + p.volume + " " + p.weightUnit + " total lifted" : "") : ""}</p>`).join("")}</section>`
        : ""
    }
    <h2>Workouts</h2>${sessions.map((h) => `<details><summary>${dateKey(new Date(h.started))} · ${esc(h.title)}</summary>${summary(h)}</details>`).join("") || "<p>Your finished workouts will appear here.</p>"}`;
}
