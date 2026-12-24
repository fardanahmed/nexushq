import { useState } from 'react';
import { api, messageOf, session, type Profile } from '../lib/api';
import { dateKey, shortDay } from '../lib/format';
import { pushAgain } from '../lib/push';
import { host } from '../lib/site';
import { Hours, Lessons, Payment } from './Fields';
import Alerts from './Alerts';
import CalendarLink from './CalendarLink';
import KeepCode from './KeepCode';

interface Props {
  profile: Profile;
  saved: (part: Partial<Profile>) => void;
  say: (text: string) => void;
  out: () => void;
}

export default function Settings({ profile, saved, say, out }: Props) {
  // Only what was changed here. The rest follows other devices: this page can stay open for days.
  const [edits, setEdits] = useState<Partial<Profile>>({});
  const p = { ...profile, ...edits };
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [off, setOff] = useState('');
  const set = (part: Partial<Profile>) => setEdits((e) => ({ ...e, ...part }));
  const today = dateKey(new Date(), p.timeZone);
  const changed = JSON.stringify(p) !== JSON.stringify(profile);

  async function save(e: React.SyntheticEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const now = await api<Profile>('/coach/profile', { signedIn: true });
      const body = { ...now, ...edits };
      const fresh = await api<Profile>('/coach/profile', {
        method: 'PUT',
        body: { ...body, daysOff: body.daysOff.filter((d) => d >= today) },
        signedIn: true,
      });
      setEdits({});
      saved(fresh);
      say('Settings saved');
    } catch (err) {
      setError(messageOf(err));
    }
    setBusy(false);
  }

  return (
    <>
      <h1>Settings</h1>
      <form className="stack narrow" onSubmit={save}>
        <section className="card">
          <h2>Your page</h2>
          <label>
            Name
            <input
              required
              maxLength={80}
              value={p.name}
              onChange={(e) => set({ name: e.target.value })}
            />
          </label>
          <label>
            What you teach
            <input
              maxLength={160}
              placeholder="Maths for school and college"
              value={p.headline}
              onChange={(e) => set({ headline: e.target.value })}
            />
          </label>
          <div>
            <label htmlFor="slug">Page address</label>
            <div className="affix">
              <span>{host()}/book/</span>
              <input
                id="slug"
                required
                minLength={3}
                maxLength={40}
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                title="Small letters, numbers and dashes"
                value={p.slug}
                onChange={(e) => set({ slug: e.target.value.toLowerCase() })}
              />
            </div>
            {p.slug !== profile.slug && (
              <p className="hint">
                Links you have already shared will stop working.
              </p>
            )}
          </div>
        </section>
        <section className="card">
          <h2>Lessons</h2>
          <Lessons p={p} set={set} />
        </section>
        <section className="card">
          <h2>Hours</h2>
          <Hours p={p} set={set} />
        </section>
        <section className="card">
          <h2>Days off</h2>
          <p>Nobody can book on these days. Lessons already booked stay.</p>
          <div className="actions" style={{ alignItems: 'flex-end' }}>
            <label>
              Date
              <input
                type="date"
                min={today}
                value={off}
                onChange={(e) => setOff(e.target.value)}
              />
            </label>
            <button
              className="btn line"
              type="button"
              disabled={!off || p.daysOff.includes(off)}
              onClick={() => {
                set({ daysOff: [...p.daysOff, off].sort() });
                setOff('');
              }}
            >
              Add a day off
            </button>
          </div>
          <ul>
            {p.daysOff
              .filter((d) => d >= today)
              .map((d) => (
                <li key={d} className="between">
                  {shortDay(`${d}T12:00:00Z`, 'UTC')}
                  <button
                    className="link"
                    type="button"
                    onClick={() =>
                      set({ daysOff: p.daysOff.filter((x) => x !== d) })
                    }
                  >
                    Remove<span className="sr-only"> {d}</span>
                  </button>
                </li>
              ))}
          </ul>
        </section>
        <section className="card">
          <h2>Getting paid</h2>
          <Payment p={p} set={set} />
        </section>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {changed && (
          <div className="save-bar">
            You have unsaved changes
            <button className="btn sun" disabled={busy} aria-busy={busy}>
              Save settings
            </button>
          </div>
        )}
      </form>
      {!profile.demoUntil && (
        <div className="stack narrow">
          <Alerts />
          <CalendarLink profile={profile} saved={saved} say={say} />
          <Account profile={profile} saved={saved} say={say} out={out} />
        </div>
      )}
    </>
  );
}

const actions = {
  '': '',
  password: 'Change the password',
  code: 'Make the code',
  delete: 'Delete everything',
};

function Account({ profile, saved, say, out }: Props) {
  const [part, setPart] = useState<keyof typeof actions>('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError('');
    try {
      if (part === 'password') {
        session.set(
          (
            await api<{ token: string }>('/auth/password', {
              method: 'PUT',
              body,
              signedIn: true,
            })
          ).token
        );
        void pushAgain();
        say('Password changed. Other devices are logged out.');
        setPart('');
      } else if (part === 'code') {
        const { recovery } = await api<{ recovery: string }>('/auth/recovery', {
          method: 'POST',
          body,
          signedIn: true,
        });
        setCode(recovery);
        saved({ hasRecovery: true });
      } else {
        await api('/auth/account', { method: 'DELETE', body, signedIn: true });
        out();
      }
    } catch (err) {
      setError(messageOf(err));
    }
    setBusy(false);
  }

  return (
    <section className="card">
      <h2>Account</h2>
      <p>{profile.email}</p>
      {!profile.hasRecovery && part === '' && (
        <p className="note">
          You have no recovery code yet. Make one, so you can get back in if you
          forget your password.
        </p>
      )}
      {code ? (
        <KeepCode
          code={code}
          next="I saved it"
          done={() => {
            setCode('');
            setPart('');
          }}
        />
      ) : part === '' ? (
        <div className="actions" style={{ gap: '0.25rem 1.25rem' }}>
          <button className="btn line" type="button" onClick={out}>
            Log out
          </button>
          <button
            className="link"
            type="button"
            onClick={() => setPart('password')}
          >
            Change the password
          </button>
          <button
            className="link"
            type="button"
            onClick={() => setPart('code')}
          >
            {profile.hasRecovery
              ? 'Make a new recovery code'
              : 'Make a recovery code'}
          </button>
          <button
            className="link"
            type="button"
            onClick={() => setPart('delete')}
          >
            Delete the account
          </button>
        </div>
      ) : (
        <form className="stack" style={{ maxWidth: '26rem' }} onSubmit={submit}>
          {part === 'delete' && (
            <p className="note">
              This deletes your page, your students' bookings and your notes. It
              cannot be undone.
            </p>
          )}
          {part === 'code' && profile.hasRecovery && (
            <p>The old code stops working.</p>
          )}
          {part === 'password' && (
            <p>
              Did somebody else know the old one? Then make a new recovery code
              after this{profile.hasCalendar && ', and a new calendar link'}.
            </p>
          )}
          <label>
            Your current password
            <input
              name="current"
              type="password"
              autoComplete="current-password"
              required
              maxLength={72}
            />
          </label>
          {part === 'password' && (
            <label>
              New password (8 characters or more)
              <input
                name="next"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={72}
              />
            </label>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="actions">
            <button
              className={`btn ${part === 'delete' ? 'danger' : ''}`}
              disabled={busy}
              aria-busy={busy}
            >
              {actions[part]}
            </button>
            <button
              className="btn line"
              type="button"
              onClick={() => {
                setPart('');
                setError('');
              }}
            >
              Go back
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
