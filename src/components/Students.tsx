import { useState } from 'react';
import type { CoachBooking } from '../lib/api';
import { dateKey, shortDay, statusText, time, whatsapp } from '../lib/format';
import type { Actions, Data } from './App';
import { save, sheet } from '../lib/sheet';
import { Monthly } from './Fees';
import { total } from './Today';

export default function Students({
  profile,
  bookings,
  monthly,
  open,
  change,
}: Data & Actions) {
  const [find, setFind] = useState('');
  const people = new Map<string, CoachBooking[]>();
  for (const b of bookings) {
    const key =
      b.client.email ||
      b.client.phone.replace(/\D/g, '') ||
      b.client.name.trim().toLowerCase();
    people.set(key, [...(people.get(key) ?? []), b]);
  }
  const tz = profile.timeZone;
  const shown = [...people].filter(([, items]) =>
    items[0].client.name.toLowerCase().includes(find.trim().toLowerCase())
  );

  return (
    <>
      <div className="between">
        <h1>Students</h1>
        {bookings.length + monthly.length > 0 && (
          <button
            className="link"
            type="button"
            onClick={() =>
              save(
                new File(
                  [sheet({ bookings, monthly, timeZone: tz })],
                  `nexushq-${dateKey(new Date(), tz)}.csv`,
                  { type: 'text/csv' }
                )
              )
            }
          >
            Download as a sheet
          </button>
        )}
      </div>
      <Monthly profile={profile} monthly={monthly} change={change} />
      <h2>Lessons by student</h2>
      {!people.size && (
        <p className="card">
          Your students appear here after their first booking.
        </p>
      )}
      {people.size > 5 && (
        <label>
          Find a student
          <input
            type="search"
            value={find}
            onChange={(e) => setFind(e.target.value)}
          />
        </label>
      )}
      {!!people.size && !shown.length && <p>No student with that name.</p>}
      <div className="stack" style={{ gap: '0.75rem' }}>
        {shown.map(([key, items]) => {
          const { name, email, phone } = items[0].client;
          const paid = items.filter((b) => b.status === 'confirmed');
          return (
            <details key={key} className="card student">
              <summary>
                <span className="who">
                  <span className="face" aria-hidden="true">
                    {name[0].toUpperCase()}
                  </span>
                  <span>
                    <b className="big">{name}</b>
                    <br />
                    {paid.length === 1
                      ? '1 confirmed lesson'
                      : `${paid.length} confirmed lessons`}
                  </span>
                </span>
                <b>{total(paid, profile.currency)} paid</b>
              </summary>
              <div className="actions">
                {phone && (
                  <a className="btn line" href={whatsapp(`Hi ${name},`, phone)}>
                    WhatsApp
                  </a>
                )}
                {email && <a href={`mailto:${email}`}>{email}</a>}
              </div>
              <ul className="rows">
                {items.map((b) => (
                  <li key={b._id}>
                    <button
                      className="row-btn"
                      type="button"
                      onClick={() => open(b._id)}
                    >
                      <span>
                        <b>{shortDay(b.start, tz)}</b>
                        <br />
                        {time(b.start, tz)}
                      </span>
                      <span>
                        {b.title}
                        {b.note && (
                          <span className="hint line-clamp-2">{b.note}</span>
                        )}
                      </span>
                      <span className={`pill ${b.status}`}>
                        {statusText[b.status]}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
      </div>
    </>
  );
}
