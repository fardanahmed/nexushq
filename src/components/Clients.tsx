import { useState } from 'react';
import type { CoachBooking } from '../lib/api';
import { money, shortDay, statusText } from '../lib/format';

interface Props {
  bookings: CoachBooking[];
  timeZone: string;
  change: (id: string, body: unknown) => Promise<boolean>;
}

export default function Clients({ bookings, timeZone, change }: Props) {
  const people = new Map<string, CoachBooking[]>();
  for (const b of bookings)
    people.set(b.client.email, [...(people.get(b.client.email) ?? []), b]);
  if (!people.size)
    return <p>Your clients appear here after their first booking.</p>;

  return (
    <div className="stack">
      {[...people].map(([email, items]) => {
        const paid = items.filter((b) => b.status === 'confirmed');
        const totals = new Map<string, number>();
        for (const b of paid)
          totals.set(b.currency, (totals.get(b.currency) ?? 0) + b.price);
        return (
          <details key={email} className="client">
            <summary>
              <b>{items[0].client.name}</b>
              <span>
                {paid.length} confirmed
                {[...totals]
                  .filter(([, t]) => t > 0)
                  .map(([c, t]) => `, ${money(t, c)} paid`)}
              </span>
            </summary>
            <p>
              <a href={`mailto:${email}`}>{email}</a> {items[0].client.phone}
            </p>
            <ul className="stack">
              {items.map((b) => (
                <Note key={b._id} b={b} timeZone={timeZone} change={change} />
              ))}
            </ul>
          </details>
        );
      })}
    </div>
  );
}

function Note({
  b,
  timeZone,
  change,
}: {
  b: CoachBooking;
  timeZone: string;
  change: Props['change'];
}) {
  const [note, setNote] = useState(b.note);
  const [state, setState] = useState('');
  return (
    <li>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          setState((await change(b._id, { note })) ? 'Saved' : 'Not saved');
        }}
      >
        <label>
          {shortDay(b.start, timeZone)}, {b.title} (
          {statusText[b.status].toLowerCase()})
          <textarea
            rows={3}
            maxLength={5000}
            value={note}
            placeholder="Only you can read this note"
            onChange={(e) => {
              setNote(e.target.value);
              setState('');
            }}
          />
        </label>
        <div className="actions">
          <button className="btn line" disabled={note === b.note}>
            Save the note
          </button>
          <span role="status">{state}</span>
        </div>
      </form>
    </li>
  );
}
