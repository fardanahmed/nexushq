import { useCallback, useEffect, useState } from 'react';
import { API, api, messageOf, type ClientBooking } from '../lib/api';
import {
  day,
  googleCalendar,
  length,
  money,
  price,
  time,
  whatsapp,
  wholeNumbers,
  zoneName,
} from '../lib/format';

const heading = {
  held: 'Your time is held. Now pay.',
  sent: 'Thanks. Your payment is being checked.',
  confirmed: 'You are booked',
  cancelled: 'This booking is cancelled',
  expired: 'This booking ran out',
};
const reached = { held: 1, sent: 2, confirmed: 3, cancelled: 0, expired: 0 };

export default function BookingStatus({ token }: { token: string }) {
  const [b, setB] = useState<ClientBooking | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [asking, setAsking] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(
    () =>
      api<ClientBooking>(`/bookings/${token}`).then(setB, (e) =>
        setError(messageOf(e))
      ),
    [token]
  );
  const waiting = b?.status === 'held' || b?.status === 'sent';
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (!waiting) return;
    // Coming back from the banking app, or waiting here, shows the latest state.
    const seen = () => {
      if (!document.hidden) void load();
    };
    const timer = setInterval(seen, 30_000);
    document.addEventListener('visibilitychange', seen);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', seen);
    };
  }, [load, waiting]);

  async function send(path: string, body: unknown = {}) {
    setBusy(path);
    setError('');
    let failed = '';
    try {
      await api(`/bookings/${token}/${path}`, { method: 'POST', body });
      setAsking(false);
    } catch (e) {
      failed = messageOf(e);
    }
    await load();
    if (failed) setError(failed);
    setBusy('');
  }

  if (!b)
    return error ? (
      <p className="error" role="alert">
        {error}
      </p>
    ) : (
      <div className="stack">
        <p role="status" className="sr-only">
          Opening your booking
        </p>
        <div className="skeleton" />
        <div className="skeleton" style={{ height: '14rem' }} />
      </div>
    );
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const live = waiting || b.status === 'confirmed';
  const at = reached[b.status];

  return (
    <div className="stack">
      {b.coach.demo && (
        <p className="note">
          This is a test page with made-up data. Do not send money.
        </p>
      )}
      <h1>{heading[b.status]}</h1>
      {live && b.price > 0 && (
        <ol className="stages">
          {['Time held', 'Payment sent', 'Confirmed'].map((s, i) => (
            <li
              key={s}
              className={i < at ? 'done' : i === at ? 'now' : ''}
              aria-current={i === at ? 'step' : undefined}
            >
              {s}
              {i < at && <span className="sr-only">, done</span>}
            </li>
          ))}
        </ol>
      )}
      <div className="card">
        <p
          className="big"
          style={live ? undefined : { textDecoration: 'line-through' }}
        >
          {day(b.start)}, {time(b.start)}
        </p>
        <p style={{ marginTop: '0.25rem' }}>
          {b.title} with {b.coach.name}, {length(b.minutes)}, {price(b)}
        </p>
        <p className="quiet" style={{ marginTop: '0.25rem' }}>
          Shown in your time zone ({zoneName(zone)}).
        </p>
        {b.status === 'confirmed' && (
          <div className="actions">
            {b.meetingLink ? (
              <a className="btn" href={b.meetingLink}>
                Join the lesson
              </a>
            ) : (
              <p>{b.coach.name} will send you the meeting link.</p>
            )}
            <a
              className="btn line"
              href={googleCalendar({
                title: `${b.title} with ${b.coach.name}`,
                start: b.start,
                minutes: b.minutes,
                details: b.meetingLink,
              })}
            >
              Add to Google Calendar
            </a>
            <a href={`${API}/api/bookings/${token}/lesson.ics`}>
              iPhone or Outlook
            </a>
          </div>
        )}
        {b.status === 'cancelled' && b.reference && (
          <p style={{ marginTop: '0.75rem' }}>
            You sent a payment with ID <b>{b.reference}</b>. Ask {b.coach.name}{' '}
            to send it back, or pick a new time and agree to use it there.
          </p>
        )}
        {!live && (
          <a className="btn" href={`/book/${b.coach.slug}/`}>
            Pick a new time
          </a>
        )}
      </div>

      {waiting && (
        <section className="card">
          <h2>
            {b.status === 'held'
              ? `Pay ${money(b.price, b.currency)}`
              : 'How you paid'}
          </h2>
          {b.payInstructions ? (
            <>
              <p className="pay">{wholeNumbers(b.payInstructions)}</p>
              <button
                className="btn line"
                type="button"
                onClick={() =>
                  navigator.clipboard.writeText(b.payInstructions).then(
                    () => setCopied(true),
                    () =>
                      setError(
                        'Could not copy. Select the text and copy it by hand.'
                      )
                  )
                }
              >
                {copied ? 'Copied' : 'Copy the payment details'}
              </button>
            </>
          ) : (
            <p>
              Ask {b.coach.name} how to pay. They have not added their payment
              details yet.
            </p>
          )}
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              void send('payment', {
                reference: new FormData(e.currentTarget).get('reference'),
              });
            }}
          >
            <label>
              Transaction ID
              <small>
                Copy it from your app after you pay. {b.coach.name} uses it to
                find your payment.
              </small>
              <input
                key={b.reference}
                name="reference"
                required
                minLength={3}
                maxLength={80}
                defaultValue={b.reference}
                autoComplete="off"
              />
            </label>
            <button
              className="btn"
              disabled={!!busy}
              aria-busy={busy === 'payment'}
            >
              {b.status === 'held' ? 'I have paid' : 'Correct the ID'}
            </button>
          </form>
          {b.status === 'held' && b.holdUntil && (
            <p>
              Pay before{' '}
              <b>
                {day(b.holdUntil)}, {time(b.holdUntil)}
              </b>
              . After that the time opens for others.
            </p>
          )}
          {b.status === 'sent' && (
            <p>
              Your time stays held until {b.coach.name} answers. This page
              updates by itself.
            </p>
          )}
        </section>
      )}

      {live && (
        <p>
          <a
            href={whatsapp(
              `${b.title} with ${b.coach.name}, ${day(b.start)} at ${time(b.start)}: ${location.href}`
            )}
          >
            Save this page to WhatsApp
          </a>
          , so you can open it again.
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {live &&
        new Date(b.start) > new Date() &&
        (asking ? (
          <div className="card">
            <p>
              Cancel this booking?{' '}
              {b.price > 0 &&
                `Ask ${b.coach.name} about money you have already sent.`}
            </p>
            <div className="actions">
              <button
                className="btn danger"
                type="button"
                disabled={!!busy}
                aria-busy={busy === 'cancel'}
                onClick={() => send('cancel')}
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
            </div>
          </div>
        ) : (
          <button
            className="link"
            style={{ justifySelf: 'start' }}
            type="button"
            onClick={() => setAsking(true)}
          >
            Cancel this booking
          </button>
        ))}
    </div>
  );
}
