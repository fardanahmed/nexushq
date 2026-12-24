import { useState } from 'react';
import { API, api, messageOf, type Profile } from '../lib/api';

// The tutor's lessons in the calendar app they already use. The API keeps only a hash of the link, so it shows once.
export default function CalendarLink({
  profile,
  saved,
  say,
}: {
  profile: Profile;
  saved: (p: Profile) => void;
  say: (text: string) => void;
}) {
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const webcal = link.replace(/^https?:/, 'webcal:');

  async function send(method: 'POST' | 'DELETE') {
    setBusy(true);
    setError('');
    setCopied(false);
    try {
      const answer = await api<{ path: string } | undefined>(
        '/coach/calendar',
        { method, signedIn: true }
      );
      setLink(answer ? `${API}/api${answer.path}` : '');
      saved({ ...profile, hasCalendar: method === 'POST' });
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
            <button
              className="link"
              type="button"
              onClick={() =>
                navigator.clipboard.writeText(link).then(
                  () => setCopied(true),
                  () => setCopied(false)
                )
              }
            >
              {copied ? 'Copied' : 'Copy the link'}
            </button>
          </div>
          <p>
            Google does this best on a computer. A new or moved lesson can take
            up to a day to show there, so your NexusHQ app stays the place to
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
