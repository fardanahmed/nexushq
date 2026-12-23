import { useCallback, useEffect, useState } from 'react';
import {
  api,
  ApiError,
  messageOf,
  session,
  type CoachBooking,
  type Profile,
} from '../lib/api';
import { whatsapp } from '../lib/format';
import Week from './Week';
import Clients from './Clients';
import Settings from './Settings';

const tabs = { week: 'Week', clients: 'Clients', settings: 'Settings' };
type Tab = keyof typeof tabs;

export default function App() {
  const [signedIn, setSignedIn] = useState(() => !!session.get());
  return signedIn ? (
    <Home
      leave={() => {
        session.clear();
        setSignedIn(false);
      }}
    />
  ) : (
    <SignIn done={() => setSignedIn(true)} />
  );
}

function SignIn({ done }: { done: () => void }) {
  const [fresh, setFresh] = useState(location.hash === '#new');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError('');
    try {
      session.set(
        (
          await api<{ token: string }>(
            `/auth/${fresh ? 'register' : 'login'}`,
            { method: 'POST', body }
          )
        ).token
      );
      done();
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  }

  return (
    <form className="stack narrow" onSubmit={submit}>
      <h1>{fresh ? 'Make your booking page' : 'Sign in'}</h1>
      {fresh && (
        <label>
          Your name
          <input name="name" autoComplete="name" required maxLength={80} />
        </label>
      )}
      <label>
        Email
        <input name="email" type="email" autoComplete="email" required />
      </label>
      <label>
        Password{fresh && ' (8 characters or more)'}
        <input
          name="password"
          type="password"
          autoComplete={fresh ? 'new-password' : 'current-password'}
          required
          minLength={fresh ? 8 : 1}
          maxLength={72}
        />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="btn" disabled={busy}>
        {fresh ? 'Make my page' : 'Sign in'}
      </button>
      <p>
        <button
          className="link"
          type="button"
          onClick={() => {
            setFresh(!fresh);
            setError('');
          }}
        >
          {fresh ? 'I already have an account' : 'Make a new account'}
        </button>
      </p>
    </form>
  );
}

function Home({ leave }: { leave: () => void }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [bookings, setBookings] = useState<CoachBooking[] | null>(null);
  const [tab, setTab] = useState<Tab>('week');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [p, b] = await Promise.all([
        api<Profile>('/coach/profile', { signedIn: true }),
        api<{ items: CoachBooking[] }>('/coach/bookings', { signedIn: true }),
      ]);
      setProfile(p);
      setBookings(b.items);
      setError('');
      return p;
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) leave();
      else setError(messageOf(e));
    }
  }, [leave]);

  useEffect(() => {
    void load().then((p) => {
      if (p && (!p.sessionTypes.length || !p.windows.length))
        setTab('settings');
    });
    const seen = () => {
      if (!document.hidden) void load();
    };
    document.addEventListener('visibilitychange', seen);
    return () => document.removeEventListener('visibilitychange', seen);
    // Runs once: load only changes when the parent re-renders after signing out.
  }, []);

  async function change(id: string, body: unknown) {
    try {
      await api(`/coach/bookings/${id}`, {
        method: 'PATCH',
        body,
        signedIn: true,
      });
      await load();
      return true;
    } catch (e) {
      setError(messageOf(e));
      return false;
    }
  }

  if (!profile || !bookings)
    return error ? (
      <p className="error" role="alert">
        {error}
      </p>
    ) : (
      <p role="status">Opening your diary.</p>
    );
  const ready = profile.sessionTypes.length > 0 && profile.windows.length > 0;

  return (
    <div className="stack">
      <div className="app-top">
        <h1>{profile.name}</h1>
        <nav aria-label="Your diary">
          {(Object.keys(tabs) as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              className="tab"
              aria-current={tab === t ? 'page' : undefined}
              onClick={() => setTab(t)}
            >
              {tabs[t]}
            </button>
          ))}
          <button type="button" className="tab" onClick={leave}>
            Sign out
          </button>
        </nav>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {ready ? (
        <Share slug={profile.slug} pay={!!profile.payInstructions} />
      ) : (
        <p className="note">
          Add at least one session and your opening hours. Then your page is
          ready to share.
        </p>
      )}
      {tab === 'week' && (
        <Week bookings={bookings} profile={profile} change={change} />
      )}
      {tab === 'clients' && (
        <Clients
          bookings={bookings}
          timeZone={profile.timeZone}
          change={change}
        />
      )}
      {tab === 'settings' && (
        <Settings
          key={profile.slug}
          profile={profile}
          saved={(p) => setProfile(p)}
        />
      )}
    </div>
  );
}

function Share({ slug, pay }: { slug: string; pay: boolean }) {
  const [copied, setCopied] = useState(false);
  const url = `${location.origin}/book/${slug}/`;
  return (
    <div className="share">
      <p>
        Your page: <a href={url}>{url.replace(/^https?:\/\//, '')}</a>
      </p>
      <div className="actions">
        <button
          className="btn line"
          type="button"
          onClick={() =>
            navigator.clipboard.writeText(url).then(
              () => setCopied(true),
              () => setCopied(false)
            )
          }
        >
          {copied ? 'Copied' : 'Copy the link'}
        </button>
        <a
          className="btn line"
          href={whatsapp(`Book a time with me here: ${url}`)}
        >
          Share on WhatsApp
        </a>
      </div>
      {!pay && (
        <p className="note">
          Your clients cannot see how to pay you yet. Add your payment details
          in Settings.
        </p>
      )}
    </div>
  );
}
