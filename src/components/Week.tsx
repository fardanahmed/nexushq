import { useState } from 'react';
import type { CoachBooking, Profile } from '../lib/api';
import {
  dateKey,
  day,
  length,
  money,
  shortDay,
  statusText,
  time,
  whatsapp,
} from '../lib/format';
import Stroke from './Stroke';

const DAY = 86_400_000;
interface Props {
  bookings: CoachBooking[];
  profile: Profile;
  change: (id: string, body: unknown) => Promise<boolean>;
}

export default function Week({ bookings, profile, change }: Props) {
  const [offset, setOffset] = useState(0);
  const [open, setOpen] = useState('');
  const tz = profile.timeZone;
  const live = bookings.filter(
    (b) =>
      b.status === 'held' || b.status === 'sent' || b.status === 'confirmed'
  );
  const toCheck = live
    .filter((b) => b.status === 'sent')
    .sort((a, b) => a.start.localeCompare(b.start));
  // Noon of each day, so a clock change never moves a column to another date.
  const today = Date.parse(`${dateKey(new Date(), tz)}T12:00:00Z`);
  const columns = Array.from({ length: 7 }, (_, i) =>
    new Date(today + (offset * 7 + i) * DAY).toISOString()
  );
  const chosen = live.find((b) => b._id === open);

  return (
    <div className="stack">
      {!!toCheck.length && (
        <section className="stack">
          <h2>Payments to check</h2>
          {toCheck.map((b) => (
            <Check key={b._id} b={b} tz={tz} change={change} />
          ))}
        </section>
      )}
      <section className="stack">
        <div className="week-head">
          <h2>
            {shortDay(columns[0], 'UTC')} to {shortDay(columns[6], 'UTC')}
          </h2>
          <div className="actions">
            <button
              className="btn line"
              type="button"
              onClick={() => setOffset(offset - 1)}
            >
              Earlier
            </button>
            {offset !== 0 && (
              <button
                className="btn line"
                type="button"
                onClick={() => setOffset(0)}
              >
                This week
              </button>
            )}
            <button
              className="btn line"
              type="button"
              onClick={() => setOffset(offset + 1)}
            >
              Later
            </button>
          </div>
        </div>
        <ol className="diary">
          {columns.map((c) => {
            const items = live
              .filter((b) => dateKey(b.start, tz) === c.slice(0, 10))
              .sort((a, b) => a.start.localeCompare(b.start));
            return (
              <li
                key={c}
                className={
                  c.slice(0, 10) === dateKey(new Date(), tz) ? 'is-today' : ''
                }
              >
                <h3>{shortDay(c, 'UTC')}</h3>
                {items.map((b) => (
                  <button
                    key={b._id}
                    type="button"
                    className={`block ${b.status === 'confirmed' ? 'is-ink' : ''}`}
                    aria-expanded={open === b._id}
                    onClick={() => setOpen(open === b._id ? '' : b._id)}
                  >
                    <Stroke ink={b.status === 'confirmed'} />
                    <span>
                      <b>{time(b.start, tz)}</b> {b.client.name}
                      {b.status !== 'confirmed' && (
                        <em>{statusText[b.status]}</em>
                      )}
                    </span>
                  </button>
                ))}
              </li>
            );
          })}
        </ol>
        {!live.length && (
          <p>Nothing booked yet. Share your page to get the first one.</p>
        )}
        {chosen && (
          <Detail key={chosen._id} b={chosen} tz={tz} change={change} />
        )}
      </section>
    </div>
  );
}

function Check({
  b,
  tz,
  change,
}: {
  b: CoachBooking;
  tz: string;
  change: Props['change'];
}) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="check">
      <div>
        <p className="big">
          {b.client.name}, {money(b.price, b.currency)}
        </p>
        <p>
          Reference <b>{b.reference}</b>
        </p>
        <p>
          {b.title}, {day(b.start, tz)} at {time(b.start, tz)}
        </p>
      </div>
      <div className="actions">
        <button
          className="btn"
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await change(b._id, { action: 'confirm' });
            setBusy(false);
          }}
        >
          Payment received
        </button>
        <a
          className="btn line"
          href={whatsapp(
            `Hi ${b.client.name}, I cannot find your payment with reference ${b.reference}. Could you check it?`,
            b.client.phone
          )}
        >
          Ask {b.client.name}
        </a>
      </div>
    </div>
  );
}

function Detail({
  b,
  tz,
  change,
}: {
  b: CoachBooking;
  tz: string;
  change: Props['change'];
}) {
  const [asking, setAsking] = useState(false);
  const link = `${location.origin}/booking/${b.token}/`;
  return (
    <div className="check">
      <div className="stack">
        <p className="big">{b.client.name}</p>
        <p>
          {b.title}, {length(b.minutes)}, {money(b.price, b.currency)}
          <br />
          {day(b.start, tz)} at {time(b.start, tz)}
          <br />
          {statusText[b.status]}
          {b.reference && `, reference ${b.reference}`}
        </p>
        <p>
          <a href={`mailto:${b.client.email}`}>{b.client.email}</a>
        </p>
      </div>
      <div className="actions">
        {b.status === 'held' && (
          <button
            className="btn"
            type="button"
            onClick={() => change(b._id, { action: 'confirm' })}
          >
            Payment received
          </button>
        )}
        <a
          className="btn line"
          href={whatsapp(
            `Your booking: ${b.title}, ${day(b.start, tz)} at ${time(b.start, tz)}. ${link}`,
            b.client.phone
          )}
        >
          Send the details on WhatsApp
        </a>
        {asking ? (
          <>
            <button
              className="btn danger"
              type="button"
              onClick={() => change(b._id, { action: 'cancel' })}
            >
              Cancel the booking
            </button>
            <button
              className="btn line"
              type="button"
              onClick={() => setAsking(false)}
            >
              Keep it
            </button>
          </>
        ) : (
          <button
            className="link"
            type="button"
            onClick={() => setAsking(true)}
          >
            Cancel this booking
          </button>
        )}
      </div>
    </div>
  );
}
