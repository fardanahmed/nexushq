import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { CoachBooking, Status } from '../src/lib/api.ts';
import { ending, lessonsIn } from '../src/lib/series.ts';

const tz = 'Asia/Karachi';
const now = new Date('2027-01-12T06:00:00Z');
const at = (start: string, name = 'Hira', status: Status = 'confirmed') =>
  ({ start, title: 'Maths', status, client: { name } }) as CoachBooking;

test('weekly lessons that stop within a week are named, with the next free start', () => {
  const [hira, ...rest] = ending(
    [
      at('2026-12-31T12:00:00Z'),
      at('2027-01-07T12:00:00Z'),
      at('2027-01-14T12:00:00Z'),
      // Goes on for longer.
      at('2026-12-30T12:00:00Z', 'Omar'),
      at('2027-01-06T12:00:00Z', 'Omar'),
      at('2027-01-13T12:00:00Z', 'Omar'),
      at('2027-01-20T12:00:00Z', 'Omar'),
      // Came once.
      at('2027-01-14T12:00:00Z', 'Sam'),
      // Took back the last one, so it ended long ago.
      at('2026-12-17T12:00:00Z', 'Noor'),
      at('2026-12-24T12:00:00Z', 'Noor'),
      at('2026-12-31T12:00:00Z', 'Noor'),
      at('2027-01-14T12:00:00Z', 'Noor', 'cancelled'),
    ],
    now,
    tz
  );
  assert.equal(rest.length, 0);
  assert.deepEqual(hira, {
    name: 'Hira',
    title: 'Maths',
    last: '2027-01-14T12:00:00Z',
    next: {
      name: 'Hira',
      title: 'Maths',
      date: '2027-01-21',
      clock: '17:00',
      weeks: 4,
      days: [0],
    },
  });
});

test('several days a week become one row, also over a clock change abroad', () => {
  const days = ['2027-03-15', '2027-03-17', '2027-03-19'];
  const lessons = days.flatMap((d) =>
    [0, 7, 14].map((n) =>
      at(
        new Date(
          Date.parse(`${d}T17:00:00Z`) +
            n * 86_400_000 -
            // London moves its clocks on 28 March.
            (n === 14 ? 3_600_000 : 0)
        ).toISOString()
      )
    )
  );
  const [row, ...rest] = ending(lessons, new Date('2027-03-28T08:00:00Z'), tz);
  assert.equal(rest.length, 0);
  assert.equal(row.next.date, '2027-04-05');
  assert.equal(row.next.clock, '21:00');
  assert.deepEqual(row.next.days, [0, 2, 4]);
});

test('lessons of a month are counted on the tutor’s calendar', () => {
  const lessons = [
    at('2026-12-31T20:00:00Z'), // 1 January, 1 am in Karachi
    at('2027-01-07T12:00:00Z', ' hira '),
    at('2027-01-14T12:00:00Z'),
    at('2027-01-15T12:00:00Z', 'Hira', 'held'),
    at('2027-01-08T12:00:00Z', 'Omar'),
  ];
  assert.deepEqual(lessonsIn(lessons, 'Hira', '2027-01', now, tz), {
    done: 2,
    missed: 0,
    ahead: 1,
  });
  const missed = lessons.map((b, i) => (i === 0 ? { ...b, missed: true } : b));
  assert.deepEqual(lessonsIn(missed, 'Hira', '2027-01', now, tz), {
    done: 1,
    missed: 1,
    ahead: 1,
  });
});
