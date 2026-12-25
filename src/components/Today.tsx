import { useState } from 'react';
import type { CoachBooking } from '../lib/api';
import {
  dateKey,
  day,
  money,
  shortDay,
  statusShort,
  time,
  whatsapp,
} from '../lib/format';
import type { Actions, Data, Visits } from './App';
import { ending } from '../lib/series';
import { owing } from '../lib/fees';
import { FeesDue } from './Fees';
import { lessonPaid } from './LessonDialogs';
import Alerts from './Alerts';
import Icon from './Icon';
import Share from './Share';

const DAY = 86_400_000;

export const total = (
  items: { price: number; currency: string }[],
  currency: string
) => {
  const sums = new Map<string, number>();
  for (const b of items)
    sums.set(b.currency, (sums.get(b.currency) ?? 0) + b.price);
  const paid = [...sums].filter(([, n]) => n > 0);
  return paid.length
    ? paid.map(([c, n]) => money(n, c)).join(' + ')
    : `${currency} 0`;
};

export default function Today({
  profile,
  bookings,
  visits,
  monthly,
  open,
  add,
  change,
}: Data & Actions) {
  const tz = profile.timeZone;
  const now = new Date();
  const today = dateKey(now, tz);
  const tomorrow = dateKey(new Date(now.getTime() + DAY), tz);
  const month = today.slice(0, 7);
  const recent = new Date(now.getTime() - 30 * DAY).toISOString();
  const live = bookings
    .filter(
      (b) =>
        b.status === 'held' || b.status === 'sent' || b.status === 'confirmed'
    )
    .sort((a, b) => a.start.localeCompare(b.start));
  const toCheck = live.filter((b) => b.status === 'sent');
  const owed = bookings.filter((b) => b.owed);
  const ahead = live.filter(
    (b) => Date.parse(b.start) + b.minutes * 60_000 > now.getTime()
  );
  const count = ahead.filter((b) => dateKey(b.start, tz) === today).length;
  const next = ahead.slice(0, 6);
  const over = ending(bookings, now, tz);
  // Nothing to count yet: sharing the page is the one thing to do.
  const fresh = !bookings.length && !monthly.length && !visits.length;
  const offer = !profile.demoUntil && <Alerts offer />;

  return (
    <>
      <div className="between">
        <div>
          <h1>{day(now, tz)}</h1>
          <p>
            {!bookings.length
              ? 'No lessons yet.'
              : count === 0
                ? 'No more lessons today.'
                : count === 1
                  ? 'One more lesson today.'
                  : `${count} more lessons today.`}
          </p>
        </div>
        <button className="btn" type="button" onClick={() => add()}>
          <Icon name="plus" />
          Add a lesson
        </button>
      </div>

      {toCheck.length > 0 && (
        <section className="stack" aria-labelledby="to-check">
          <h2 id="to-check">Payments to check</h2>
          {toCheck.map((b) => (
            <Check
              key={b._id}
              b={b}
              tz={tz}
              from={profile.name}
              change={change}
            />
          ))}
        </section>
      )}

      {owed.length > 0 && (
        <section className="stack" aria-labelledby="owed">
          <h2 id="owed">Cancelled after payment</h2>
          {owed.map((b) => (
            <Check
              key={b._id}
              b={b}
              tz={tz}
              from={profile.name}
              change={change}
            />
          ))}
        </section>
      )}

      <FeesDue profile={profile} monthly={monthly} change={change} />

      {!profile.payInstructions && (
        <p className="note">
          Students can't see how to pay you yet.{' '}
          <a href="#settings">Add your payment details</a>
        </p>
      )}

      <div className="home">
        <section className="card">
          <h2>Next lessons</h2>
          {!next.length && (
            <p>Nothing booked yet. Share your page to get the first one.</p>
          )}
          {[...new Set(next.map((b) => dateKey(b.start, tz)))].map((date) => (
            <section key={date} className="day">
              <h3>
                {date === today
                  ? 'Today'
                  : `${date === tomorrow ? 'Tomorrow, ' : ''}${day(`${date}T12:00:00Z`, 'UTC')}`}
              </h3>
              <ul className="rows">
                {next
                  .filter((b) => dateKey(b.start, tz) === date)
                  .map((b) => (
                    <li key={b._id}>
                      <button
                        className="row-btn"
                        type="button"
                        onClick={() => open(b._id)}
                      >
                        <b>{time(b.start, tz)}</b>
                        <span>
                          <b>{b.client.name}</b>
                          <br />
                          {b.title}
                        </span>
                        <span className={`pill ${b.status}`}>
                          {statusShort[b.status]}
                        </span>
                      </button>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </section>
        {!fresh && (
          <dl className="tiles">
            <div>
              <dt>
                Paid for{' '}
                {new Intl.DateTimeFormat('en-GB', {
                  month: 'long',
                  timeZone: tz,
                }).format(now)}
              </dt>
              <dd>
                {total(
                  [
                    ...bookings.filter(
                      (b) =>
                        b.status === 'confirmed' &&
                        dateKey(b.start, tz).startsWith(month)
                    ),
                    ...monthly.flatMap((s) =>
                      s.paid
                        .filter((p) => p.month === month)
                        .map((p) => ({ price: p.amount, currency: s.currency }))
                    ),
                  ],
                  profile.currency
                )}
              </dd>
            </div>
            <div>
              <dt>Waiting for payment</dt>
              <dd>
                {total(
                  [
                    ...live.filter((b) => b.status !== 'confirmed'),
                    ...monthly.map((s) => ({
                      price: s.fee * owing(s, today).length,
                      currency: s.currency,
                    })),
                  ],
                  profile.currency
                )}
              </dd>
            </div>
            <div>
              <dt>Lessons booked in 30 days</dt>
              <dd>{bookings.filter((b) => b.createdAt > recent).length}</dd>
            </div>
            <div>
              <dt>Page visits in 30 days</dt>
              <dd>{visits.reduce((n, v) => n + v.count, 0)}</dd>
            </div>
          </dl>
        )}
        <div className="stack">
          {!fresh && offer}
          {over.length > 0 && (
            <section className="card" aria-labelledby="ending">
              <h2 id="ending">Weekly lessons ending soon</h2>
              <ul className="rows">
                {over.slice(0, 5).map((e) => (
                  <li key={`${e.name} ${e.title}`} className="fee">
                    <p>
                      <b className="big">{e.name}</b>
                      <br />
                      {e.title}, last one on {day(e.last, tz)}
                    </p>
                    <div className="actions">
                      <button
                        className="btn line"
                        type="button"
                        onClick={() => add(e.next)}
                      >
                        Add more weeks
                        <span className="sr-only"> for {e.name}</span>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="card">
            <h2>Your booking page</h2>
            <Share slug={profile.slug} />
          </section>
          {fresh ? offer : <Chart visits={visits} today={today} />}
        </div>
      </div>
    </>
  );
}

// A payment to look for, or one to give back.
function Check({
  b,
  tz,
  from,
  change,
}: {
  b: CoachBooking;
  tz: string;
  from: string;
  change: Actions['change'];
}) {
  const [busy, setBusy] = useState(false);
  const { name, phone } = b.client;
  const amount = money(b.price, b.currency);
  const when = `${day(b.start, tz)} at ${time(b.start, tz)}`;
  return (
    <div className="check">
      <div>
        <p className="big">
          {name}, {amount}
        </p>
        {!b.owed ? (
          <p>
            Look for ID <b>{b.reference}</b> in your bank or wallet app.
          </p>
        ) : b.reference ? (
          <p>
            If payment <b>{b.reference}</b> reached you, send it back or agree
            on another lesson.
          </p>
        ) : (
          <p>Send the money back or agree on another lesson.</p>
        )}
        <p className="quiet">
          {b.title}, {when}
        </p>
      </div>
      <div className="actions">
        <button
          className="btn paid"
          type="button"
          disabled={busy}
          aria-busy={busy}
          onClick={async () => {
            setBusy(true);
            await change(
              `/coach/bookings/${b._id}`,
              'PATCH',
              { action: b.owed ? 'settled' : 'confirm' },
              b.owed
                ? `Settled with ${name}`
                : `${name} is confirmed for ${when}.`,
              b.owed ? undefined : lessonPaid(b, from, tz)
            );
            setBusy(false);
          }}
        >
          {b.owed ? 'It is settled' : 'Payment received'}
        </button>
        <a
          className="btn line"
          href={whatsapp(
            b.owed
              ? `Hi ${name}, your lesson on ${when} is cancelled. Shall I send your ${amount} back, or do you want another time?`
              : `Hi ${name}, I cannot find your payment with ID ${b.reference}. Could you check it?`,
            phone
          )}
        >
          {b.owed ? `Ask ${name}` : `Not there? Ask ${name}`}
        </a>
      </div>
    </div>
  );
}

function Chart({ visits, today }: { visits: Visits[]; today: string }) {
  const [at, setAt] = useState(-1);
  const counts = new Map(visits.map((v) => [v.day, v.count]));
  const days = Array.from({ length: 30 }, (_, i) => {
    const key = new Date(Date.parse(`${today}T12:00:00Z`) - (29 - i) * DAY)
      .toISOString()
      .slice(0, 10);
    return { key, count: counts.get(key) ?? 0 };
  });
  const top = Math.max(...days.map((d) => d.count), 1);
  const label = (key: string) => shortDay(`${key}T12:00:00Z`, 'UTC');
  const words = (n: number) => (n === 1 ? '1 visit' : `${n} visits`);
  return (
    <section className="card">
      <div className="between">
        <h2>Page visits per day</h2>
        <p className="quiet">
          {at < 0
            ? `Busiest day: ${words(Math.max(...days.map((d) => d.count)))}`
            : `${label(days[at].key)}: ${words(days[at].count)}`}
        </p>
      </div>
      <div className="bars" aria-hidden="true" onPointerLeave={() => setAt(-1)}>
        {days.map((d, i) => (
          <i
            key={d.key}
            onPointerEnter={() => setAt(i)}
            style={{ '--v': d.count / top } as React.CSSProperties}
          />
        ))}
      </div>
      <p className="between quiet" style={{ marginTop: '0.375rem' }}>
        <span>{label(days[0].key)}</span>
        <span>Today</span>
      </p>
      <details>
        <summary className="quiet tall">Show the numbers</summary>
        <table className="numbers">
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">Visits</th>
            </tr>
          </thead>
          <tbody>
            {days
              .filter((d) => d.count)
              .reverse()
              .map((d) => (
                <tr key={d.key}>
                  <td>{label(d.key)}</td>
                  <td>{d.count}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
