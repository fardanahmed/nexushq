import { useState } from 'react';
import { API, api, messageOf, type Profile } from '../lib/api';
import Copy from './Copy';

// The tutor's lessons in the calendar app they already use. The API keeps only a hash of the link, so it shows once.
export default function CalendarLink({
  profile,
  saved,
  say,
}: {
  profile: Profile;
  saved: (part: Partial<Profile>) => void;
  say: (text: string) => void;
}) {
  const [made, setLink] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Another tab or device may have stopped it.
  const link = profile.hasCalendar ? made : '';
  const webcal = link.replace(/^https?:/, 'webcal:');

  async function send(method: 'POST' | 'DELETE') {
    setBusy(true);
    setError('');
    try {
      const answer = await api<{ path: string } | undefined>(
        '/coach/calendar',
        { method, signedIn: true }
      );
      setLink(answer ? `${API}/api${answer.path}` : '');
      saved({ hasCalendar: method === 'POST' });
      if (method === 'DELETE') say('The calendar link no longer works');
    } catch (e) {
      setError(messageOf(e));
    }
    setBusy(false);
  }

  return (
    <section className="card">
      <h2>Your calendar app</h2>
      <p>
        {link
          ? 'Add it now. We show this link once.'
          : profile.hasCalendar
            ? 'Your calendar app has a link to your lessons. Lost it? Make a new one, and the old one stops.'
            : 'See your lessons in Google Calendar or in the calendar of your phone. It works one way: your other plans there do not block times on your page.'}
      </p>
      {link && (
        <>
          <output className="address long" aria-label="Your calendar link">
            {link}
          </output>
          <div className="actions">
            <a
              className="btn"
              target="_blank"
              rel="noopener"
              href={`https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`}
            >
              Add to Google Calendar
            </a>
            <a className="btn line" href={webcal}>
              Add on an iPhone or Mac
            </a>
            <Copy text={link} label="Copy the link" className="link" />
          </div>
          <p>
            Google does this best on a computer. A new or moved lesson can take
            up to a day to show there, so your Till Paid app stays the place to
            look.
          </p>
          <p>
            Whoever has this link can see your students' names and times. Do not
            share it.
          </p>
        </>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        {!link && (
          <button
            className="btn line"
            type="button"
            disabled={busy}
            aria-busy={busy}
            onClick={() => void send('POST')}
          >
            {profile.hasCalendar ? 'Make a new link' : 'Make a calendar link'}
          </button>
        )}
        {profile.hasCalendar && (
          <button
            className="link stop"
            type="button"
            disabled={busy}
            onClick={() => void send('DELETE')}
          >
            Stop the link
          </button>
        )}
      </div>
    </section>
  );
}
