import { useState } from 'react';
import {
  clock24,
  dateKey,
  day,
  moment,
  shortDay,
  state,
  time,
} from '../lib/format';
import { list } from '../lib/fees';
import type { Actions, Data } from './App';
import Icon from './Icon';

const DAY = 86_400_000;
const two = (n: number) => String(n).padStart(2, '0');
const minutes = (clock: string) =>
  Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));
const clockWords = (clock: string) => time(`2000-01-01T${clock}:00Z`, 'UTC');
const hour = (h: number) => `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`;

export default function Calendar({
  profile,
  bookings,
  open,
  add,
}: Data & Actions) {
  const tz = profile.timeZone;
  const today = dateKey(new Date(), tz);
  const [chosen, setChosen] = useState(today);
  // Noon, so a clock change never moves a day to another date.
  const noon = Date.parse(`${chosen}T12:00:00Z`);
  const monday = noon - ((new Date(noon).getUTCDay() + 6) % 7) * DAY;
  const days = Array.from({ length: 7 }, (_, i) =>
    new Date(monday + i * DAY).toISOString()
  );
  const live = bookings
    .filter(
      (b) =>
        b.status === 'held' || b.status === 'sent' || b.status === 'confirmed'
    )
    .map((b) => ({
      ...b,
      date: dateKey(b.start, tz),
      from: minutes(clock24(b.start, tz)),
    }));
  const shown = live.filter((b) => days.some((d) => d.startsWith(b.date)));
  // One spare hour above and below the opening hours.
  const from = Math.max(
    0,
    Math.floor(
      Math.min(
        ...profile.windows.map((w) => minutes(w.start)),
        ...shown.map((b) => b.from)
      ) / 60
    ) - 1
  );
  const to = Math.min(
    24,
    Math.ceil(
      Math.max(
        ...profile.windows.map((w) => minutes(w.end)),
        ...shown.map((b) => b.from + b.minutes)
      ) / 60
    ) + 1
  );
  const free = !live.some((b) => b.date === chosen);
  const off = profile.daysOff.includes(chosen);
  const openAt = profile.windows
    .filter((w) => w.day === new Date(noon).getUTCDay())
    .map((w) => `${clockWords(w.start)} to ${clockWords(w.end)}`);
  const after = live
    .filter((b) => b.date > chosen && b.start > new Date().toISOString())
    .sort((a, b) => a.start.localeCompare(b.start))[0];
  const hours = Array.from({ length: to - from }, (_, i) => from + i);
  const move = (n: number) =>
    setChosen(new Date(noon + n * 7 * DAY).toISOString().slice(0, 10));

  return (
    <>
      <div className="between">
        <h1>
          {new Intl.DateTimeFormat('en-GB', {
            month: 'long',
            year: 'numeric',
            timeZone: 'UTC',
          }).format(noon)}
        </h1>
        <div className="actions weeks">
          <button
            className="btn line"
            type="button"
            aria-label="The week before"
            onClick={() => move(-1)}
          >
            <Icon name="back" />
          </button>
          <button
            className="btn line"
            type="button"
            aria-label="The week after"
            onClick={() => move(1)}
          >
            <Icon name="next" />
          </button>
        </div>
        <div className="actions">
          <button
            className="btn line"
            type="button"
            disabled={chosen === today}
            onClick={() => setChosen(today)}
          >
            Today
          </button>
          <button
            className="btn"
            type="button"
            onClick={() => add({ date: chosen < today ? today : chosen })}
          >
            <Icon name="plus" />
            Add a lesson
          </button>
        </div>
      </div>
      <div className="card">
        <div className="cal-days">
          {days.map((d) => {
            const key = d.slice(0, 10);
            const those = live.filter((b) => b.date === key);
            const n = those.length;
            // The most urgent lesson of the day gives the dot its colour.
            const tone = (['sent', 'held', 'confirmed'] as const).find((t) =>
              those.some((b) => b.status === t)
            );
            return (
              <button
                key={key}
                type="button"
                className={`cal-day ${key === today ? 'today' : ''}`}
                aria-pressed={key === chosen}
                aria-label={`${shortDay(d, 'UTC')}, ${n === 1 ? '1 lesson' : `${n} lessons`}`}
                onClick={() => setChosen(key)}
              >
                {new Intl.DateTimeFormat('en-GB', {
                  weekday: 'short',
                  timeZone: 'UTC',
                }).format(new Date(d))}{' '}
                <b>{Number(key.slice(8))}</b>
                <i className={tone} />
              </button>
            );
          })}
        </div>
        {free && (
          <div className="cal-empty">
            <h2>No lessons on {day(`${chosen}T12:00:00Z`, 'UTC')}</h2>
            <p>
              {off
                ? 'You took this day off.'
                : openAt.length
                  ? `Open for booking from ${list(openAt)}.`
                  : 'Closed for booking.'}
            </p>
            {after && (
              <p>
                Next is <b>{after.client.name}</b>,{' '}
                <button
                  className="link"
                  type="button"
                  onClick={() => setChosen(after.date)}
                >
                  {day(after.start, tz)} at {time(after.start, tz)}
                </button>
              </p>
            )}
          </div>
        )}
        <div className={`cal ${free ? 'free' : ''}`}>
          <ol className="cal-hours" aria-hidden="true">
            {hours.map((h) => (
              <li key={h}>{hour(h)}</li>
            ))}
          </ol>
          {days.map((d) => {
            const key = d.slice(0, 10);
            const windows = profile.daysOff.includes(key)
              ? []
              : profile.windows.filter(
                  (w) => w.day === new Date(d).getUTCDay()
                );
            return (
              <div
                className={`cal-col ${key === chosen ? 'chosen' : ''} ${key === today ? 'now' : ''}`}
                key={key}
              >
                {hours.map((h) => {
                  const clock = `${two(h)}:00`;
                  const past =
                    (moment(key, clock, tz) ?? '') < new Date().toISOString();
                  return (
                    <button
                      key={h}
                      type="button"
                      // The mouse and touch way in. The keyboard uses "Add a lesson".
                      tabIndex={-1}
                      disabled={past}
                      className={`slot ${windows.some((w) => minutes(w.start) < (h + 1) * 60 && minutes(w.end) > h * 60) ? '' : 'shut'}`}
                      aria-label={`Add a lesson, ${shortDay(d, 'UTC')} at ${hour(h)}`}
                      onClick={() => add({ date: key, clock })}
                    />
                  );
                })}
                {shown
                  .filter((b) => b.date === key)
                  .map((b) => (
                    <button
                      key={b._id}
                      type="button"
                      className={`cal-item ${state(b).tone} ${b.minutes < 45 ? 'short' : ''}`}
                      style={{
                        top: `calc(var(--row) * ${(b.from - from * 60) / 60} + 1px)`,
                        height: `calc(var(--row) * ${b.minutes / 60} - 3px)`,
                      }}
                      aria-label={`${b.client.name}, ${b.title}, ${shortDay(b.start, tz)} at ${time(b.start, tz)}, ${state(b).text}`}
                      onClick={() => open(b._id)}
                    >
                      <b>{b.client.name}</b>
                      {b.minutes >= 45 && <span>{b.title}</span>}
                    </button>
                  ))}
              </div>
            );
          })}
        </div>
      </div>
      {shown.length > 0 && (
        <p className="key">
          <span style={{ '--c': 'var(--leaf)' } as React.CSSProperties}>
            Confirmed
          </span>
          <span style={{ '--c': 'var(--coral)' } as React.CSSProperties}>
            Check the payment
          </span>
          <span style={{ '--c': 'var(--sun)' } as React.CSSProperties}>
            Waiting for payment
          </span>
          {shown.some((b) => b.missed) && (
            <span style={{ '--c': 'var(--line)' } as React.CSSProperties}>
              Did not come
            </span>
          )}
        </p>
      )}
    </>
  );
}
