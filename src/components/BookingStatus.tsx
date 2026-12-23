import { useCallback, useEffect, useState } from 'react';
import { api, messageOf, type ClientBooking } from '../lib/api';
import {
  day,
  googleCalendar,
  length,
  money,
  time,
  whatsapp,
  zoneName,
} from '../lib/format';
import Stroke from './Stroke';

const heading = {
  held: 'Your time is pencilled in',
  sent: 'Payment sent, waiting for a check',
  confirmed: 'You are booked',
  cancelled: 'This booking is cancelled',
  expired: 'This booking ran out',
};

export default function BookingStatus({ token }: { token: string }) {
  const [b, setB] = useState<ClientBooking | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(
    () =>
      api<ClientBooking>(`/bookings/${token}`).then(setB, (e) =>
        setError(messageOf(e))
      ),
    [token]
  );
  useEffect(() => {
    void load();
    // Coming back from the banking app shows the latest state.
    const seen = () => {
      if (!document.hidden) void load();
    };
    document.addEventListener('visibilitychange', seen);
    return () => document.removeEventListener('visibilitychange', seen);
  }, [load]);

  async function send(path: string, body?: unknown) {
    setBusy(true);
    setError('');
    try {
      await api(`/bookings/${token}/${path}`, {
        method: 'POST',
        body: body ?? {},
      });
      setAsking(false);
    } catch (e) {
      setError(messageOf(e));
    }
    await load();
    setBusy(false);
  }

  if (!b)
    return error ? (
      <p className="error" role="alert">
        {error}
      </p>
    ) : (
      <p role="status">Opening your booking.</p>
    );
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const live =
    b.status === 'held' || b.status === 'sent' || b.status === 'confirmed';
  const summary = `${b.title} with ${b.coach.name}, ${day(b.start)} at ${time(b.start)}`;

  return (
    <div className="stack">
      <h1>{heading[b.status]}</h1>
      <div
        className={`ticket ${b.status === 'confirmed' ? 'is-ink' : ''} ${live ? '' : 'is-off'}`}
      >
        <div className="block">
          <Stroke ink={b.status === 'confirmed'} />
        </div>
        <div>
          <p className="big">
            {day(b.start)}, {time(b.start)}
          </p>
          <p>
            {b.title} with {b.coach.name}
          </p>
          <p>
            {length(b.minutes)}, {money(b.price, b.currency)}
          </p>
          <p className="quiet">Shown in your time zone ({zoneName(zone)}).</p>
        </div>
      </div>

      {(b.status === 'held' || b.status === 'sent') && (
        <section className="stack">
          <h2>
            {b.status === 'held'
              ? `Pay ${money(b.price, b.currency)}`
              : 'How you paid'}
          </h2>
          {b.payInstructions ? (
            <>
              <p className="pay">{b.payInstructions}</p>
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
              Transaction ID or reference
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
            <button className="btn" disabled={busy}>
              {b.status === 'held' ? 'I have paid' : 'Correct the reference'}
            </button>
          </form>
          <p>
            {b.status === 'held'
              ? `Pay before ${day(b.holdUntil!)}, ${time(b.holdUntil!)}. After that the time opens for others.`
              : `${b.coach.name} checks their account and confirms. Your time stays held until then. Keep this page's link to see the answer.`}
          </p>
        </section>
      )}

      {b.status === 'confirmed' && (
        <div className="actions">
          {b.meetingLink ? (
            <a className="btn" href={b.meetingLink}>
              Join the session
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
        </div>
      )}

      {!live && (
        <p>
          <a className="btn" href={`/book/${b.coach.slug}/`}>
            Pick a new time
          </a>
        </p>
      )}
      {live && (
        <p>
          <a href={whatsapp(`${summary}: ${location.href}`)}>
            Save this page to WhatsApp
          </a>
        </p>
      )}
      {live &&
        new Date(b.start) > new Date() &&
        (asking ? (
          <div className="ask">
            <p>
              Cancel this booking?{' '}
              {b.price > 0 &&
                `Ask ${b.coach.name} about money you have already sent.`}
            </p>
            <div className="actions">
              <button
                className="btn danger"
                type="button"
                disabled={busy}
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
          <p>
            <button
              className="link"
              type="button"
              onClick={() => setAsking(true)}
            >
              Cancel this booking
            </button>
          </p>
        ))}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
