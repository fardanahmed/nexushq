import type { CoachBooking } from './api.ts';
import { clock24, dateKey } from './format.ts';

const DAY = 86_400_000;
const HOUR = 3_600_000;

// What the "Add a lesson" form can start with.
export interface Start {
  date?: string;
  clock?: string;
  name?: string;
  title?: string;
  weeks?: number;
  // Days after `date`, for a lesson on several days of the week. The day itself is 0.
  days?: number[];
}
export interface Ending {
  name: string;
  title: string;
  last: string;
  next: Start;
}

const person = (b: CoachBooking) => b.client.name.trim().toLowerCase();
const counts = (b: CoachBooking) =>
  b.status === 'held' || b.status === 'sent' || b.status === 'confirmed';

// Weekly lessons that run out: the last one is this week or was in the past six days, and the two weeks before had one too.
export function ending(
  bookings: CoachBooking[],
  now: Date,
  tz: string
): Ending[] {
  const rows = new Map<string, CoachBooking[]>();
  for (const b of bookings.filter(counts)) {
    const key = `${person(b)}|${b.title}`;
    rows.set(key, [...(rows.get(key) ?? []), b]);
  }
  return [...rows.values()].flatMap((lessons) => {
    const starts = lessons.map((b) => Date.parse(b.start));
    // An hour of play: with a student abroad, the lesson moves when the clocks change.
    const week = (at: number, n: number) =>
      starts.some((s) => Math.abs(s - at - n * 7 * DAY) <= HOUR);
    const over = lessons
      .filter((b) => {
        const at = Date.parse(b.start);
        return (
          at < now.getTime() + 7 * DAY &&
          at > now.getTime() - 6 * DAY &&
          week(at, -1) &&
          week(at, -2) &&
          !starts.some(
            (s) =>
              s > at + DAY &&
              Math.abs(((s - at + HOUR) % (7 * DAY)) - HOUR) <= HOUR
          )
        );
      })
      .sort((a, b) => a.start.localeCompare(b.start));
    if (!over.length) return [];
    // The same student at another hour is a row of its own. One of them is enough to start with.
    const clock = clock24(over[0].start, tz);
    const same = over.filter((b) => clock24(b.start, tz) === clock);
    const noon = (iso: string) => Date.parse(`${dateKey(iso, tz)}T12:00:00Z`);
    const first = noon(same[0].start);
    return [
      {
        name: same[0].client.name,
        title: same[0].title,
        last: same.at(-1)!.start,
        next: {
          name: same[0].client.name,
          title: same[0].title,
          date: new Date(first + 7 * DAY).toISOString().slice(0, 10),
          clock,
          weeks: 4,
          days: [
            ...new Set(
              same.map((b) => Math.round((noon(b.start) - first) / DAY))
            ),
          ].filter((d) => d < 7),
        },
      },
    ];
  });
}

// How many confirmed lessons a student had in a month, missed, and still has to come to.
export function lessonsIn(
  bookings: CoachBooking[],
  name: string,
  month: string,
  now: Date,
  tz: string
) {
  const those = bookings.filter(
    (b) =>
      b.status === 'confirmed' &&
      person(b) === name.trim().toLowerCase() &&
      dateKey(b.start, tz).startsWith(month)
  );
  const missed = those.filter((b) => b.missed).length;
  const past = those.filter((b) => Date.parse(b.start) < now.getTime()).length;
  return { done: past - missed, missed, ahead: those.length - past };
}
