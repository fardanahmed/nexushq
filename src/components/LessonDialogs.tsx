import { useEffect, useMemo, useRef, useState } from 'react';
import type { CoachBooking } from '../lib/api';
import {
  clock24,
  dateKey,
  day,
  fullDay,
  latest,
  length,
  moment,
  money,
  price,
  state,
  time,
  whatsapp,
  zoneName,
  zoneWords,
} from '../lib/format';
import { moves, places } from '../lib/abroad';
import { receiptText, type Receipt } from '../lib/receipt';
import type { Start } from '../lib/series';
import type { Actions, Data } from './App';
import Icon from './Icon';
import ReceiptPicture from './ReceiptPicture';

export function Sheet({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog
      className="sheet-dialog"
      ref={ref}
      aria-labelledby="sheet-title"
      onClose={close}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
    >
      <div className="stack">
        <div className="between" style={{ flexWrap: 'nowrap' }}>
          <h2 id="sheet-title">{title}</h2>
          <button
            className="link"
            type="button"
            aria-label="Close"
            onClick={() => ref.current?.close()}
          >
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

const lessonReceipt = (b: CoachBooking, from: string, tz: string): Receipt => ({
  from,
  student: b.client.name,
  what: `${b.title}, ${fullDay(dateKey(b.start, tz))}`,
  amount: money(b.price, b.currency),
  reference: b.reference,
  date: fullDay(dateKey(new Date(), tz)),
});

// What the bar shows when a lesson is paid.
export const lessonPaid = (b: CoachBooking, from: string, tz: string) => {
  const r = lessonReceipt(b, from, tz);
  return {
    amount: r.amount,
    receipt: whatsapp(receiptText(r), b.client.phone),
    undo: { action: 'reopen' },
  };
};

const SKIPPED =
  'The clocks change then, so that time does not exist. Pick another one.';

export function Lesson({
  b,
  tz,
  from,
  change,
  close,
}: {
  b: CoachBooking;
  tz: string;
  from: string;
  change: Actions['change'];
  close: () => void;
}) {
  const [part, setPart] = useState<'' | 'move' | 'cancel' | 'receipt'>('');
  const [date, setDate] = useState(dateKey(b.start, tz));
  const [clock, setClock] = useState(clock24(b.start, tz));
  const [note, setNote] = useState(b.note);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const link = `${location.origin}/booking/${b.token}/`;
  const receipt = useMemo(() => lessonReceipt(b, from, tz), [b, from, tz]);
  const live =
    b.status === 'held' || b.status === 'sent' || b.status === 'confirmed';

  async function send(
    what: string,
    body: unknown,
    done: string,
    paid?: Parameters<Actions['change']>[4]
  ) {
    setBusy(what);
    setError('');
    const failed = await change(
      `/coach/bookings/${b._id}`,
      'PATCH',
      body,
      done,
      paid
    );
    setBusy('');
    if (failed) setError(failed);
    // The bar with the receipt is behind this dialog.
    else if (paid) close();
    else setPart('');
  }

  return (
    <Sheet title={b.client.name} close={close}>
      <div className="stack tight">
        <span className={`pill ${state(b).tone}`}>{state(b).text}</span>
        <p className="big">
          {day(b.start, tz)}, {time(b.start, tz)}
        </p>
        <p>
          {b.title}, {length(b.minutes)}, {price(b)}
        </p>
        {b.reference && (
          <p>
            Payment ID <b>{b.reference}</b>
          </p>
        )}
        {b.client.phone && (
          <p>
            WhatsApp <b>{b.client.phone}</b>
          </p>
        )}
        {b.client.email && (
          <p>
            <a href={`mailto:${b.client.email}`}>{b.client.email}</a>
          </p>
        )}
      </div>
      {live && (
        <div className="actions">
          {b.status !== 'confirmed' && (
            <button
              className="btn paid"
              type="button"
              disabled={!!busy}
              aria-busy={busy === 'pay'}
              onClick={() =>
                send(
                  'pay',
                  { action: 'confirm' },
                  `${b.client.name} is confirmed for ${day(b.start, tz)} at ${time(b.start, tz)}.`,
                  lessonPaid(b, from, tz)
                )
              }
            >
              Payment received
            </button>
          )}
          <a
            className="btn line"
            href={whatsapp(
              `Your lesson: ${b.title}, ${day(b.start, tz)} at ${time(b.start, tz)}, ${zoneWords(b.start, tz)}. ${link}`,
              b.client.phone
            )}
          >
            Message {b.client.name.split(' ')[0]} on WhatsApp
          </a>
          {b.status === 'confirmed' && b.price > 0 && part !== 'receipt' && (
            <button
              className="btn line"
              type="button"
              onClick={() => setPart('receipt')}
            >
              Make a receipt
            </button>
          )}
          {b.status === 'confirmed' && Date.parse(b.start) < Date.now() && (
            <button
              className="btn line"
              type="button"
              disabled={!!busy}
              aria-busy={busy === 'missed'}
              onClick={() =>
                send(
                  'missed',
                  { missed: !b.missed },
                  `${b.client.name} ${b.missed ? 'came' : 'did not come'}`
                )
              }
            >
              {b.missed ? 'They did come' : 'Did not come'}
            </button>
          )}
        </div>
      )}
      {b.missed && b.status === 'confirmed' && (
        <p className="hint">
          For a make-up lesson, move this one to a new time.
        </p>
      )}
      <form
        className="stack tight"
        onSubmit={(e) => {
          e.preventDefault();
          void send('note', { note }, 'Note saved');
        }}
      >
        <label>
          Your note
          <textarea
            rows={3}
            maxLength={5000}
            value={note}
            placeholder="Only you can read this"
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        {note !== b.note && (
          <button
            className="btn line"
            disabled={!!busy}
            aria-busy={busy === 'note'}
            style={{ justifySelf: 'start' }}
          >
            Save the note
          </button>
        )}
      </form>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {live && part === '' && (
        <div className="between last">
          <button
            className="link"
            type="button"
            onClick={() => setPart('move')}
          >
            Move to another time
          </button>
          <button
            className="link stop"
            type="button"
            onClick={() => setPart('cancel')}
          >
            Cancel the lesson
          </button>
        </div>
      )}
      {part === 'receipt' && (
        <ReceiptPicture phone={b.client.phone} r={receipt} />
      )}
      {part === 'move' && (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            const start = moment(date, clock, tz);
            if (start)
              void send('move', { start }, 'Lesson moved. Tell your student.');
            else setError(SKIPPED);
          }}
        >
          <div className="pair">
            <label>
              New date
              <input
                type="date"
                required
                min={dateKey(new Date(), tz)}
                max={latest(tz)}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
            <label>
              New time
              <input
                type="time"
                required
                step={900}
                value={clock}
                onChange={(e) => setClock(e.target.value)}
              />
            </label>
          </div>
          <div className="actions">
            <button
              className="btn"
              disabled={!!busy}
              aria-busy={busy === 'move'}
            >
              Move the lesson
            </button>
            <button
              className="btn line"
              type="button"
              onClick={() => setPart('')}
            >
              Keep the time
            </button>
          </div>
        </form>
      )}
      {part === 'cancel' && (
        <div className="stack">
          <p className="note">
            The time opens for others.{' '}
            {b.price > 0 &&
              b.status !== 'held' &&
              `Till Paid does not send money back. ${b.client.name} stays on your Home page until you have settled it.`}
          </p>
          <div className="actions">
            <button
              className="btn danger"
              type="button"
              disabled={!!busy}
              aria-busy={busy === 'cancel'}
              onClick={() =>
                send('cancel', { action: 'cancel' }, 'Lesson cancelled')
              }
            >
              Cancel the lesson
            </button>
            <button
              className="btn line"
              type="button"
              onClick={() => setPart('')}
            >
              Keep it
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

const DAY = 86_400_000;
const weekday = (at: Date, length: 'long' | 'short') =>
  new Intl.DateTimeFormat('en-GB', { weekday: length, timeZone: 'UTC' }).format(
    at
  );

export function AddLesson({
  profile,
  bookings,
  monthly,
  at,
  change,
  close,
}: Data & {
  at: Start;
  change: Actions['change'];
  close: () => void;
}) {
  const tz = profile.timeZone;
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState(at.name ?? '');
  const [weeks, setWeeks] = useState(at.weeks ?? 1);
  const [date, setDate] = useState(at.date ?? dateKey(new Date(), tz));
  // The field can be empty for a moment.
  const first = useRef(date);
  // Days after the date, for a lesson on several days of the week.
  const [also, setAlso] = useState(() => (at.days ?? []).filter(Boolean));
  const count = weeks > 1 ? weeks * (also.length + 1) : 1;
  const [taken, setTaken] = useState<string[]>([]);
  const paysMonthly = monthly.filter((s) => !s.ended);
  const known = new Map<string, { phone: string; email?: string }>([
    ...paysMonthly.map((s) => [s.name, s] as const),
    ...bookings.map((b) => [b.client.name, b.client] as const),
  ]);
  const covered = paysMonthly.some(
    (s) => s.name.toLowerCase() === name.trim().toLowerCase()
  );

  async function submit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<
      string,
      string
    >;
    const start = moment(f.date, f.clock, tz);
    if (!start) return setError(SKIPPED);
    setBusy(true);
    setError('');
    const client = known.get(name.trim());
    let missed: string[] = [];
    const failed = await change(
      '/coach/bookings',
      'POST',
      {
        type: f.type,
        start,
        weeks,
        ...(weeks > 1 && also.length > 0 && { days: [0, ...also] }),
        zone: f.zone || undefined,
        paid: f.paid === 'on',
        monthly: f.monthly === 'on',
        name,
        phone: f.phone || client?.phone,
        email: client?.email,
      },
      (answer) => {
        const { made, taken } = answer as { made: number; taken: string[] };
        missed = taken;
        const last =
          Date.parse(start) + ((weeks - 1) * 7 + Math.max(0, ...also)) * DAY;
        return made > 1 && !taken.length
          ? `${made} lessons added for ${name.trim()}, the last on ${day(new Date(last), tz)}`
          : `${name.trim()} is on your calendar`;
      }
    );
    setBusy(false);
    if (failed) setError(failed);
    else if (missed.length) setTaken(missed);
    else close();
  }

  if (taken.length)
    return (
      <Sheet title="Some times were not free" close={close}>
        <p>
          {name.trim()} is on your calendar for the other times. Pick another
          time for {taken.length === 1 ? 'this one' : 'these'}:
        </p>
        <ul>
          {taken.map((t) => (
            <li key={t}>
              {day(t, tz)}, {time(t, tz)}
            </li>
          ))}
        </ul>
        <button className="btn wide" type="button" onClick={close}>
          Done
        </button>
      </Sheet>
    );

  return (
    <Sheet title="Add a lesson" close={close}>
      <form className="stack" onSubmit={submit}>
        <label>
          Student
          <input
            required
            maxLength={80}
            list="students"
            placeholder="Type a name or pick a student"
            autoComplete="off"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <datalist id="students">
          {[...known.keys()].map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
        <label>
          WhatsApp number (optional)
          <input name="phone" type="tel" maxLength={30} />
        </label>
        <label>
          Lesson
          <select
            name="type"
            defaultValue={
              profile.sessionTypes.find((t) => t.title === at.title)?._id
            }
          >
            {profile.sessionTypes.map((t) => (
              <option key={t._id} value={t._id}>
                {t.title}, {length(t.minutes)},{' '}
                {money(t.price, profile.currency)}
              </option>
            ))}
          </select>
        </label>
        <div className="pair">
          <label>
            Date
            <input
              name="date"
              type="date"
              required
              value={date}
              onChange={(e) => {
                const to = e.target.value;
                setDate(to);
                if (!to) return;
                // Tuesday stays Tuesday when the first day changes.
                const moved =
                  (Date.parse(to) - Date.parse(first.current)) / DAY;
                first.current = to;
                setAlso(
                  also
                    .map((n) => (((n - moved) % 7) + 7) % 7)
                    .filter(Boolean)
                    .sort()
                );
              }}
              min={dateKey(new Date(), tz)}
              max={latest(tz)}
            />
          </label>
          <label>
            Time
            <input
              name="clock"
              type="time"
              required
              step={900}
              defaultValue={at.clock ?? '16:00'}
            />
          </label>
        </div>
        <label>
          Repeat
          <select
            value={weeks}
            onChange={(e) => setWeeks(Number(e.target.value))}
          >
            <option value="1">Just this once</option>
            {[2, 3, 4, 6, 8, 10, 12].map((n) => (
              <option key={n} value={n}>
                Weekly for {n} weeks
              </option>
            ))}
          </select>
        </label>
        {weeks > 1 && date && (
          <fieldset>
            <legend>Days of the week</legend>
            <div className="month">
              {[0, 1, 2, 3, 4, 5, 6].map((n) => {
                const at = new Date(Date.parse(`${date}T12:00:00Z`) + n * DAY);
                return (
                  <label key={n}>
                    <input
                      type="checkbox"
                      aria-label={weekday(at, 'long')}
                      checked={!n || also.includes(n)}
                      disabled={!n}
                      onChange={() =>
                        setAlso(
                          also.includes(n)
                            ? also.filter((d) => d !== n)
                            : [...also, n].sort()
                        )
                      }
                    />
                    {weekday(at, 'short')}
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}
        {weeks > 1 && (
          <label>
            When clocks change, follow the time in
            <select name="zone">
              <option value="">{zoneName(tz)}, your own</option>
              {places
                .filter(([, zone]) => zone !== tz && moves(zone))
                .map(([place, zone]) => (
                  <option key={zone} value={zone}>
                    {place}
                  </option>
                ))}
            </select>
          </label>
        )}
        {covered ? (
          <label className="tick" key="monthly">
            <input name="monthly" type="checkbox" defaultChecked />
            Covered by the monthly fee
          </label>
        ) : (
          <label className="tick" key="paid">
            <input name="paid" type="checkbox" />
            Already paid
          </label>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="btn wide" disabled={busy} aria-busy={busy}>
          {count > 1 ? `Add ${count} lessons` : 'Add the lesson'}
        </button>
      </form>
    </Sheet>
  );
}
