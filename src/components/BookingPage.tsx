import { useEffect, useState } from 'react';
import {
  api,
  ApiError,
  messageOf,
  type CoachPage,
  type SessionType,
} from '../lib/api';
import {
  dateKey,
  day,
  length,
  money,
  shortDay,
  time,
  zoneName,
} from '../lib/format';

export default function BookingPage({ coach }: { coach: CoachPage }) {
  const [type, setType] = useState<SessionType | null>(
    coach.sessionTypes.length === 1 ? coach.sessionTypes[0] : null
  );
  const [slots, setSlots] = useState<string[] | null>(null);
  const [date, setDate] = useState('');
  const [start, setStart] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [round, setRound] = useState(0);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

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

  const dates = [...new Set(slots?.map((s) => dateKey(s)))];

  async function submit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError('');
    try {
      const { token } = await api<{ token: string }>(
        `/coaches/${coach.slug}/bookings`,
        { method: 'POST', body: { type: type!._id, start, ...f } }
      );
      location.assign(`/booking/${token}/`);
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
      if (err instanceof ApiError && err.status === 409) setRound((n) => n + 1);
    }
  }

  if (!coach.sessionTypes.length)
    return <p>{coach.name} has not added any sessions yet. Come back later.</p>;

  return (
    <div className="stack">
      <fieldset>
        <legend>1. Pick a session</legend>
        <div className="choices">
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
              <b>{t.title}</b>
              <span>
                {length(t.minutes)}, {money(t.price, coach.currency)}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {type && (
        <fieldset>
          <legend>2. Pick a time</legend>
          {!slots && !error && <p role="status">Looking for free times.</p>}
          {slots?.length === 0 && (
            <p>
              No free times in the next three weeks. Ask {coach.name} to open
              more.
            </p>
          )}
          {!!slots?.length && (
            <>
              <p className="quiet">
                Times are shown in your time zone ({zoneName(zone)}).
              </p>
              <div className="days">
                {dates.map((d) => {
                  const first = slots.find((s) => dateKey(s) === d)!;
                  return (
                    <label key={d} className="chip">
                      <input
                        type="radio"
                        name="date"
                        checked={date === d}
                        onChange={() => {
                          setDate(d);
                          setStart('');
                        }}
                      />
                      {shortDay(first)}
                    </label>
                  );
                })}
              </div>
              <div className="times">
                {slots
                  .filter((s) => dateKey(s) === date)
                  .map((s) => (
                    <label key={s} className="chip">
                      <input
                        type="radio"
                        name="time"
                        checked={start === s}
                        onChange={() => {
                          setError('');
                          setStart(s);
                        }}
                      />
                      {time(s)}
                    </label>
                  ))}
              </div>
            </>
          )}
        </fieldset>
      )}

      {type && start && (
        <form onSubmit={submit} className="stack">
          <h2>3. Who is it for?</h2>
          <label>
            Your name
            <input name="name" autoComplete="name" required maxLength={80} />
          </label>
          <label>
            Email
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={200}
            />
          </label>
          <label>
            WhatsApp number (optional)
            <input name="phone" type="tel" autoComplete="tel" maxLength={30} />
          </label>
          <button className="btn" disabled={busy}>
            {busy ? 'Holding your time' : `Hold ${day(start)}, ${time(start)}`}
          </button>
          <p className="quiet">
            {type.price > 0
              ? `The next page shows how to pay ${coach.name}. Your time is held for up to ${coach.holdHours} hours.`
              : 'This session is free, so it is confirmed straight away.'}
          </p>
        </form>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
