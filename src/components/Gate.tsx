import { useEffect, useRef, useState } from 'react';
import { api, messageOf, session, wake } from '../lib/api';

// Sign up and log in share one form. The page decides which one it is.
export default function Gate({ fresh }: { fresh: boolean }) {
  const [name, setName] = useState('');
  const typed = useRef<HTMLInputElement>(null);
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (session.get()) location.replace('/app/');
    else wake();
    // Keep a name that was typed before this script was ready.
    if (typed.current?.value) setName(typed.current.value);
  }, []);

  async function submit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError('');
    try {
      const { token } = await api<{ token: string }>(
        `/auth/${fresh ? 'register' : 'login'}`,
        { method: 'POST', body }
      );
      session.set(token);
      location.assign(fresh ? '/start/' : '/app/');
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  }

  const address =
    name
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 30) || 'your-name';

  return (
    <div className="gate">
      <form className="gate-form stack" onSubmit={submit} method="post">
        <div>
          <h1>{fresh ? 'Create your page' : 'Welcome back'}</h1>
          <p style={{ marginTop: '0.5rem' }}>
            {fresh
              ? 'Free while in beta. Already have an account? '
              : 'New here? '}
            <a href={fresh ? '/login/' : '/signup/'}>
              {fresh ? 'Log in' : 'Sign up'}
            </a>
          </p>
          {fresh && (
            <p>
              Not sure yet? <a href="/try/">Look around first</a>
            </p>
          )}
        </div>
        {fresh && (
          <label>
            Your name
            <input
              ref={typed}
              name="name"
              autoComplete="name"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
        )}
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
        <div>
          <label htmlFor="password">Password</label>
          <span className="secret">
            <input
              id="password"
              name="password"
              type={show ? 'text' : 'password'}
              autoComplete={fresh ? 'new-password' : 'current-password'}
              required
              minLength={fresh ? 8 : 1}
              maxLength={72}
              aria-describedby={fresh ? 'rule' : undefined}
            />
            <button
              type="button"
              aria-pressed={show}
              aria-label={`${show ? 'Hide' : 'Show'} the password`}
              onClick={() => setShow(!show)}
            >
              {show ? 'Hide' : 'Show'}
            </button>
          </span>
          {fresh && (
            <span className="hint" id="rule" style={{ marginTop: '0.375rem' }}>
              8 characters or more. Save it somewhere: there is no reset by
              email yet.
            </span>
          )}
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="btn wide" disabled={busy} aria-busy={busy}>
          {fresh
            ? busy
              ? 'Creating your page'
              : 'Sign up'
            : busy
              ? 'Logging in'
              : 'Log in'}
        </button>
        {fresh ? (
          <p className="quiet">
            By signing up you accept the <a href="/terms/">terms</a>. See what
            we store in the <a href="/privacy/">privacy page</a>.
          </p>
        ) : (
          <p className="quiet">
            Forgot your password? <a href="/contact/">Write to us</a>.
          </p>
        )}
      </form>
      <aside className="gate-side" aria-hidden="true">
        <div className="sheet">
          <p className="address">
            nexushq.tech/book/{fresh ? address : 'your-name'}
          </p>
          <div className="who">
            <span className="face">
              {(name.trim()[0] ?? 'Y').toUpperCase()}
            </span>
            <div>
              <p className="big">{name.trim() || 'Your name'}</p>
              <p>Pick a time</p>
            </div>
          </div>
          <div className="mini-times">
            {[
              '4:00 pm',
              '5:00 pm',
              '6:00 pm',
              '7:00 pm',
              '8:00 pm',
              '9:00 pm',
            ].map((t, i) => (
              <span
                key={t}
                className={i === 2 ? 'on' : i === 1 || i === 4 ? 'off' : ''}
              >
                {t}
              </span>
            ))}
          </div>
        </div>
        <p>
          {fresh
            ? 'This is the page your students will see.'
            : 'Your students book here.'}
        </p>
      </aside>
    </div>
  );
}
