import { useEffect, useRef, useState } from 'react';
import { api, messageOf, session, wake } from '../lib/api';
import { host } from '../lib/site';
import KeepCode from './KeepCode';

const words = {
  signup: {
    title: 'Create your page',
    button: 'Sign up',
    busy: 'Creating your page',
    path: 'register',
    to: '/start/',
  },
  login: {
    title: 'Welcome back',
    button: 'Log in',
    busy: 'Logging in',
    path: 'login',
    to: '/app/',
  },
  forgot: {
    title: 'Set a new password',
    button: 'Set the password',
    busy: 'Checking the code',
    path: 'recover',
    to: '/app/',
  },
};

// Sign up, log in and a new password share one form. The page decides which one it is.
export default function Gate({ page }: { page: keyof typeof words }) {
  const fresh = page === 'signup';
  const forgot = page === 'forgot';
  const { title, button, busy: wait, path, to } = words[page];
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const form = useRef<HTMLFormElement>(null);
  const typed = useRef<HTMLInputElement>(null);
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (session.get()) location.replace('/app/');
    else wake();
    // Keep a name that was typed before this script was ready.
    if (typed.current?.value) setName(typed.current.value);
    // The same for a tap on the button, see EarlyTap.
    if (form.current?.dataset.tapped === '') form.current.requestSubmit();
  }, []);

  async function submit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError('');
    try {
      // Fails when the browser blocks storage. Better now than after the account is made.
      session.set('');
      const { token, recovery } = await api<{
        token: string;
        recovery?: string;
      }>(`/auth/${path}`, { method: 'POST', body });
      session.set(token);
      if (recovery) setCode(recovery);
      else location.assign(to);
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

  if (code)
    return (
      <div className="wrap keep">
        <h1 ref={(h) => h?.focus()} tabIndex={-1}>
          Keep this code
        </h1>
        <KeepCode
          code={code}
          next={
            fresh ? 'I saved it, set up my page' : 'I saved it, open my page'
          }
          done={() => location.assign(to)}
        />
      </div>
    );

  return (
    <div className="gate spots">
      <form
        ref={form}
        className="gate-form stack"
        onSubmit={submit}
        method="post"
      >
        <div>
          <h1>{title}</h1>
          <p style={{ marginTop: '0.5rem' }}>
            {fresh
              ? 'Free for now. Already have an account? '
              : forgot
                ? 'You need the code we showed you when you signed up. Remember the password? '
                : 'New here? '}
            <a href={page === 'login' ? '/signup/' : '/login/'}>
              {page === 'login' ? 'Sign up' : 'Log in'}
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
        {forgot && (
          <label>
            Recovery code
            <small>
              16 letters and numbers. Capitals and dashes do not matter.
            </small>
            <input
              name="code"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              required
              maxLength={100}
              placeholder="XXXX-XXXX-XXXX-XXXX"
            />
          </label>
        )}
        <div>
          <label htmlFor="password">
            {forgot ? 'New password' : 'Password'}
          </label>
          <span className="secret">
            <input
              id="password"
              name="password"
              type={show ? 'text' : 'password'}
              autoComplete={
                page === 'login' ? 'current-password' : 'new-password'
              }
              required
              minLength={page === 'login' ? 1 : 8}
              maxLength={72}
              aria-describedby={page === 'login' ? undefined : 'rule'}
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
          {page !== 'login' && (
            <span className="hint" id="rule" style={{ marginTop: '0.375rem' }}>
              8 characters or more.
            </span>
          )}
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
            {forgot && ' If you just set a new password, log in with it.'}
          </p>
        )}
        <button className="btn wide" disabled={busy} aria-busy={busy}>
          {busy ? wait : button}
        </button>
        {fresh ? (
          <p className="quiet">
            By signing up you accept the <a href="/terms/">terms</a>. See what
            we store in the <a href="/privacy/">privacy page</a>.
          </p>
        ) : (
          <p className="quiet">
            {forgot ? (
              <>
                No code? <a href="/contact/">Write to us</a> with the email you
                signed up with.
              </>
            ) : (
              <a href="/forgot/">Forgot your password?</a>
            )}
          </p>
        )}
      </form>
      <aside className="gate-side" aria-hidden="true">
        <div className="sheet">
          <p className="address">
            {host()}/book/{fresh ? address : 'your-name'}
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
