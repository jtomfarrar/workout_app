import { dateKey, type Enrollment, type Slot, type Template } from "./model";
import { createId } from "./id";

export function day(value: string) {
  const d = new Date(value + "T12:00:00");
  if (
    !/^\d{4}-\d\d-\d\d$/.test(value) ||
    !Number.isFinite(d.getTime()) ||
    dateKey(d) !== value
  )
    throw Error("Choose a valid calendar date.");
  return d;
}
export function addDays(value: string, amount: number) {
  const d = day(value);
  d.setDate(d.getDate() + amount);
  return dateKey(d);
}
export function validDays(days: number[], frequency: number) {
  return (
    Number.isInteger(frequency) &&
    frequency >= 1 &&
    frequency <= 7 &&
    days.length === frequency &&
    new Set(days).size === frequency &&
    days.every((d) => Number.isInteger(d) && d >= 0 && d < 7)
  );
}
function matching(date: string, days: number[]) {
  while (!days.includes(day(date).getDay())) date = addDays(date, 1);
  return date;
}
export function enroll(
  start: string,
  weeks: number,
  frequency: number,
  days: number[],
): Enrollment {
  if (!validDays(days, frequency))
    throw Error("Select exactly one weekday per weekly session.");
  if (!Number.isInteger(weeks) || weeks < 1 || weeks > 260)
    throw Error("Choose 1–260 program weeks.");
  const slots: Slot[] = [];
  let date = start;
  for (let i = 0; i < weeks * frequency; i++) {
    date = matching(date, days);
    slots.push({
      index: i,
      date,
      original: date,
      template: (["A", "B", "C"] as Template[])[i % 3],
    });
    date = addDays(date, 1);
  }
  return {
    id: createId(),
    start,
    weeks,
    frequency,
    days: [...days],
    slots,
  };
}
export function reschedule(
  e: Enrollment,
  index: number,
  date: string,
  allowAdjacent = false,
) {
  const slot = e.slots[index],
    prior = e.slots[index - 1];
  day(date);
  if (!slot || slot.session || date < e.start || (prior && date <= prior.date))
    throw Error(
      "Choose a date after the preceding workout and within the enrollment.",
    );
  if (e.slots.slice(index + 1).some((s) => s.session && s.date <= date))
    throw Error(
      "A completed session already occupies this part of the schedule.",
    );
  if (!allowAdjacent && prior && addDays(prior.date, 1) === date)
    throw Error(
      "Allow consecutive training days explicitly or choose another date.",
    );
  slot.date = date;
  for (let i = index + 1; i < e.slots.length; i++) {
    const min = addDays(e.slots[i - 1].date, allowAdjacent ? 1 : 2);
    if (e.slots[i].date >= min) break;
    if (e.slots[i].session)
      throw Error("A completed workout prevents this change.");
    e.slots[i].date = matching(min, e.days);
  }
}
export function changeDays(e: Enrollment, days: number[], from: string) {
  if (!validDays(days, e.frequency))
    throw Error("Keep the same number of weekly sessions.");
  let date = from;
  for (const slot of e.slots) {
    if (slot.session || slot.date < from) {
      if (slot.date >= date) date = addDays(slot.date, 1);
      continue;
    }
    slot.date = matching(date, days);
    date = addDays(slot.date, 1);
  }
  e.days = [...days];
}
