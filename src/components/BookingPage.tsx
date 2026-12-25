import { useEffect, useRef, useState } from 'react';
import {
  API,
  api,
  ApiError,
  messageOf,
  session,
  type CoachPage,
  type SessionType,
} from '../lib/api';
import {
  clock24,
  DAY,
  dateKey,
  day,
  length,
  mondayOf,
  money,
  time,
  zoneName,
} from '../lib/format';
import Problem from './Problem';

const week = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const parts = [
  ['Morning', 0, 12],
  ['Afternoon', 12, 17],
  ['Evening', 17, 24],
] as const;

export default function BookingPage({ coach }: { coach: CoachPage }) {
  const [type, setType] = useState<SessionType | null>(
    coach.sessionTypes.length === 1 ? coach.sessionTypes[0] : null
  );
  const [slots, setSlots] = useState<string[] | null>(null);
  const [date, setDate] = useState('');
  const [start, setStart] = useState('');
  // Goes with the booking, so that sending it again after a lost answer gives the same booking back.
  const [request, setRequest] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [round, setRound] = useState(0);
  const form = useRef<HTMLFormElement>(null);
  const lessons = useRef<HTMLDivElement>(null);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  useEffect(() => {
    // One visit per browser session, and never the tutor's own.
    const key = `nexushq-seen-${coach.slug}`;
    try {
      if (session.get() || sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch {
      // Storage is blocked, so this visit cannot be told from the next one.
      return;
    }
    void fetch(`${API}/api/coaches/${coach.slug}/visits`, {
      method: 'POST',
      keepalive: true,
    }).catch(() => undefined);
  }, [coach.slug]);

  // On a slow phone a lesson can be tapped before this script runs. Nothing reports that tap, so look for it once.
  useEffect(() => {
    const boxes = lessons.current?.querySelectorAll('input') ?? [];
    const early = [...boxes].findIndex((box) => box.checked);
    if (early >= 0) setType(coach.sessionTypes[early]);
  }, [coach.sessionTypes]);

  useEffect(() => {
    if (!type) return;
    let stale = false;
    setSlots(null);
    setStart('');
    api<{ slots: string[] }>(
      `/coaches/${coach.slug}/slots?type=${type._id}`
    ).then(
      (r) => {
        if (stale) return;
        setSlots(r.slots);
        setDate((d) =>
          r.slots.some((s) => dateKey(s) === d)
            ? d
            : r.slots[0]
              ? dateKey(r.slots[0])
              : ''
        );
      },
      (e) => !stale && setError(messageOf(e))
    );
    return () => {
      stale = true;
    };
  }, [type, coach.slug, round]);

  const [reach, setReach] = useState({ phone: '', email: '' });
  const chosen = !!start;
  useEffect(() => {
    if (chosen) form.current?.scrollIntoView({ block: 'nearest' });
  }, [chosen]);

  const open = new Set(slots?.map((s) => dateKey(s)));
  // Whole weeks from this Monday to the last day with a free time.
  const today = Date.parse(`${dateKey(new Date())}T12:00:00Z`);
  const monday = mondayOf(today);
  const last = slots?.length
    ? Date.parse(`${dateKey(slots[slots.length - 1])}T12:00:00Z`)
    : today;
  const days = Array.from(
    { length: Math.ceil((last - monday + DAY) / (7 * DAY)) * 7 },
    (_, i) => new Date(monday + i * DAY).toISOString()
  );
  const times = slots?.filter((s) => dateKey(s) === date) ?? [];

  async function submit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError('');
    try {
      const { token } = await api<{ token: string }>(
        `/coaches/${coach.slug}/bookings`,
        { method: 'POST', body: { type: type!._id, start, request, ...f } }
      );
      location.assign(`/booking/${token}/`);
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
      if (err instanceof ApiError && err.status === 409) setRound((n) => n + 1);
    }
  }

  return (
    <div className="wrap page book">
      {coach.demo && (
        <p className="note">
          This is a test page with made-up data. Do not send money.
        </p>
      )}
      <aside className="card">
        <div className="who">
          <span className="face" aria-hidden="true">
            {coach.name[0].toUpperCase()}
          </span>
          <div>
            <h1 style={{ fontSize: '1.625rem' }}>{coach.name}</h1>
            {coach.headline && <p>{coach.headline}</p>}
          </div>
        </div>
        {type && (
          <div>
            <p className="big">{type.title}</p>
            <p>
              {length(type.minutes)}, {money(type.price, coach.currency)}
            </p>
            {start && (
              <p style={{ marginTop: '0.5rem' }}>
                <b>
                  {day(start)}, {time(start)}
                </b>
              </p>
            )}
          </div>
        )}
        <p className="quiet">
          {type && type.price === 0
            ? 'This one is free, so it is confirmed straight away.'
            : `You pay ${coach.name} directly after you pick a time. No account needed.`}
        </p>
      </aside>

      {!coach.sessionTypes.length ? (
        <p className="card">
          {coach.name} has not added any lessons yet. Come back later.
        </p>
      ) : (
        <div className="stack">
          <fieldset className="card">
            <legend className="sr-only">Pick a lesson</legend>
            <h2 aria-hidden="true">Pick a lesson</h2>
            <div className="choices" ref={lessons}>
              {coach.sessionTypes.map((t) => (
                <label key={t._id} className="choice">
                  <input
                    type="radio"
                    name="session"
                    checked={type?._id === t._id}
                    onChange={() => {
                      setError('');
                      setType(t);
                    }}
                  />
                  <span>
                    {t.title}
                    <small>{length(t.minutes)}</small>
                  </span>
                  <b>{money(t.price, coach.currency)}</b>
                </label>
              ))}
            </div>
          </fieldset>

          {type && (
            <fieldset className="card" aria-busy={!slots}>
              <legend className="sr-only">Pick a day and time</legend>
              <h2 aria-hidden="true">Pick a day and time</h2>
              {!slots && !error && (
                <>
                  <p role="status" className="sr-only">
                    Looking for free times
                  </p>
                  <div className="skeleton" style={{ height: '15rem' }} />
                </>
              )}
              {slots?.length === 0 && (
                <p>
                  No free times in the next three weeks. Ask {coach.name} to
                  open more.
                </p>
              )}
              {!!slots?.length && (
                <>
                  <div className="month">
                    {week.map((w) => (
                      <span key={w} aria-hidden="true">
                        {w}
                      </span>
                    ))}
                    {days.map((d, i) => {
                      const key = d.slice(0, 10);
                      const n = Number(key.slice(8));
                      const free = open.has(key);
                      return (
                        <label key={key} className={free ? '' : 'none'}>
                          <input
                            type="radio"
                            name="date"
                            disabled={!free}
                            checked={date === key}
                            aria-label={day(d, 'UTC')}
                            onChange={() => {
                              setDate(key);
                              setStart('');
                            }}
                          />
                          {n}
                          {(n === 1 || i === 0) && (
                            <small>
                              {new Intl.DateTimeFormat('en-GB', {
                                month: 'short',
                                timeZone: 'UTC',
                              }).format(new Date(d))}
                            </small>
                          )}
                        </label>
                      );
                    })}
                  </div>
                  {parts.map(([name, from, to]) => {
                    const some = times.filter((s) => {
                      const h = Number(clock24(s).slice(0, 2));
                      return h >= from && h < to;
                    });
                    return (
                      !!some.length && (
                        <div key={name}>
                          <h3 style={{ fontSize: '1rem' }}>{name}</h3>
                          <div className="times">
                            {some.map((s) => (
                              <label key={s}>
                                <input
                                  type="radio"
                                  name="time"
                                  checked={start === s}
                                  onChange={() => {
                                    setError('');
                                    setStart(s);
                                    setRequest(crypto.randomUUID());
                                  }}
                                />
                                {time(s)}
                              </label>
                            ))}
                          </div>
                        </div>
                      )
                    );
                  })}
                  <p className="quiet">
                    Times are shown in your time zone ({zoneName(zone)}).
                  </p>
                </>
              )}
            </fieldset>
          )}

          {type && start && (
            <form ref={form} onSubmit={submit} className="card stack">
              <h2>Your details</h2>
              <label style={{ marginTop: 0 }}>
                Your name
                <input
                  name="name"
                  autoComplete="name"
                  required
                  maxLength={80}
                />
              </label>
              <p style={{ marginTop: 0 }}>
                How can {coach.name} reach you? One of the two is enough.
              </p>
              <label style={{ marginTop: 0 }}>
                WhatsApp number
                <input
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  value={reach.phone}
                  onChange={(e) =>
                    setReach({ ...reach, phone: e.target.value })
                  }
                  required={!reach.email}
                  maxLength={30}
                />
              </label>
              <label style={{ marginTop: 0 }}>
                Email
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={reach.email}
                  onChange={(e) =>
                    setReach({ ...reach, email: e.target.value })
                  }
                  required={!reach.phone}
                  maxLength={200}
                />
              </label>
              <div style={{ marginTop: 0 }}>
                <button
                  className="btn large wide"
                  disabled={busy}
                  aria-busy={busy}
                >
                  {busy
                    ? 'Holding your time'
                    : `${type.price > 0 ? 'Hold' : 'Book'} ${day(start)}, ${time(start)}`}
                </button>
                {type.price > 0 && (
                  <p className="quiet" style={{ marginTop: '0.75rem' }}>
                    Next you see how to pay. Your time is held for up to{' '}
                    {coach.holdHours === 1
                      ? 'an hour'
                      : `${coach.holdHours} hours`}
                    .
                  </p>
                )}
              </div>
            </form>
          )}
          <Problem text={error} />
        </div>
      )}
    </div>
  );
}
