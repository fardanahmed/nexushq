import { useCallback, useEffect, useState } from 'react';
import {
  api,
  ApiError,
  messageOf,
  session,
  type CoachBooking,
  type MonthlyStudent,
  type Profile,
} from '../lib/api';
import type { Start } from '../lib/series';
import { pushAgain, pushOff } from '../lib/push';
import Icon from './Icon';
import Today from './Today';
import Calendar from './Calendar';
import Students from './Students';
import Settings from './Settings';
import { AddLesson, Lesson } from './LessonDialogs';
import Toast, { type Paid, type Said } from './Toast';

const tabs = {
  today: 'Home',
  calendar: 'Calendar',
  students: 'Students',
  settings: 'Settings',
} as const;
type Tab = keyof typeof tabs;
const tabNow = (): Tab =>
  location.hash.slice(1) in tabs ? (location.hash.slice(1) as Tab) : 'today';

export interface Visits {
  day: string;
  count: number;
}
export interface Data {
  profile: Profile;
  bookings: CoachBooking[];
  visits: Visits[];
  monthly: MonthlyStudent[];
}
export interface Actions {
  open: (id: string) => void;
  add: (at?: Start) => void;
  // Sends one change, reloads and says what happened. Gives the error text back, or an empty string.
  // `done` can read the API's answer first. `paid` makes it a receipt, and `paid.undo` is the change that takes it back.
  change: (
    path: string,
    method: string,
    body: unknown,
    done: string | ((answer: unknown) => string),
    paid?: Omit<Paid, 'undo'> & { undo?: unknown }
  ) => Promise<string>;
}

const closes = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', {
    weekday: 'long',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

// Also when the sign-in has run out. Notifications stay on then: the same tutor logs in again.
const leave = () => {
  session.clear();
  location.assign('/login/');
};
const out = async () => {
  // The next person on this device must not read about your students.
  await Promise.race([
    pushOff().catch(() => {}),
    new Promise((done) => setTimeout(done, 2000)),
  ]);
  leave();
};

export default function App() {
  const [data, setData] = useState<Data | null>(null);
  const [tab, setTab] = useState<Tab>(tabNow);
  const [error, setError] = useState('');
  const [said, setSaid] = useState<Said | null>(null);
  const say = useCallback((text: string) => setSaid({ text }), []);
  const hush = useCallback(() => setSaid(null), []);
  const [open, setOpen] = useState('');
  const [adding, setAdding] = useState<Start | null>(null);

  const load = useCallback(async () => {
    try {
      const [profile, b, v, m] = await Promise.all([
        api<Profile>('/coach/profile', { signedIn: true }),
        api<{ items: CoachBooking[] }>('/coach/bookings', { signedIn: true }),
        api<{ days: Visits[] }>('/coach/visits', { signedIn: true }),
        api<{ items: MonthlyStudent[] }>('/coach/monthly', { signedIn: true }),
      ]);
      if (!profile.sessionTypes.length || !profile.windows.length)
        return location.replace('/start/');
      setData({
        profile,
        bookings: b.items,
        visits: v.days,
        monthly: m.items,
      });
      setError('');
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) leave();
      else setError(messageOf(e));
    }
  }, []);

  useEffect(() => {
    if (!session.get()) return location.replace('/login/');
    void load();
    const seen = () => {
      if (!document.hidden) void load();
    };
    // New payments appear by themselves while the page is open.
    const timer = setInterval(seen, 60_000);
    const moved = () => {
      setTab(tabNow());
      scrollTo(0, 0);
    };
    addEventListener('hashchange', moved);
    document.addEventListener('visibilitychange', seen);
    // A tapped notification brings this page back with news.
    const told = (e: MessageEvent<string>) => {
      location.hash = e.data || 'today';
      void load();
    };
    navigator.serviceWorker?.addEventListener('message', told);
    return () => {
      clearInterval(timer);
      removeEventListener('hashchange', moved);
      document.removeEventListener('visibilitychange', seen);
      navigator.serviceWorker?.removeEventListener('message', told);
    };
  }, [load]);

  const real = !!data && !data.profile.demoUntil;
  useEffect(() => {
    if (real) void pushAgain();
  }, [real]);

  const actions: Actions = {
    open: setOpen,
    add: (at = {}) => setAdding(at),
    change: async (path, method, body, done, paid) => {
      let answer: unknown;
      try {
        answer = await api(path, { method, body, signedIn: true });
      } catch (e) {
        const text = messageOf(e);
        say(text);
        // Often the student or another device was faster.
        void load();
        return text;
      }
      // Said first: the lists take a second to come back.
      setSaid({
        text: typeof done === 'string' ? done : done(answer),
        paid: paid && {
          ...paid,
          undo: paid.undo
            ? () => {
                // The button goes at once, so a second tap finds nothing to undo.
                say('Taking it back');
                void actions.change(
                  path,
                  method,
                  paid.undo,
                  'Not paid after all'
                );
              }
            : undefined,
        },
      });
      await load();
      return '';
    },
  };
  const toCheck =
    data?.bookings.filter((b) => b.status === 'sent' || b.owed).length ?? 0;
  const chosen = data?.bookings.find((b) => b._id === open);

  return (
    <div className="app">
      <nav className="app-nav" aria-label="Your page">
        <a className="brand" href="/">
          <img src="/favicon.svg" alt="" width="32" height="32" />
          Till Paid
        </a>
        {(Object.keys(tabs) as Tab[]).map((t) => (
          <a
            key={t}
            href={`#${t}`}
            aria-current={tab === t ? 'page' : undefined}
          >
            <Icon name={t} />
            {tabs[t]}
            {t === 'today' && toCheck > 0 && (
              <span className="count">
                {toCheck}
                <span className="sr-only"> to check</span>
              </span>
            )}
          </a>
        ))}
        <button className="leave" type="button" onClick={() => void out()}>
          <Icon name="leave" />
          Log out
        </button>
      </nav>
      <div className="app-main">
        <div className="stack">
          {error && (
            <p className="error" role="alert">
              {error}{' '}
              <button
                className="link"
                type="button"
                onClick={() => void load()}
              >
                Try again
              </button>
            </p>
          )}
          {data?.profile.demoUntil && (
            <p className="note">
              {tab === 'today'
                ? `This is a test account. The students are made up, so press anything. It closes on ${closes(data.profile.demoUntil)}.`
                : 'Test account.'}{' '}
              <a href="/signup/" onClick={session.clear}>
                Create your own page
              </a>
            </p>
          )}
          {!data && !error && (
            <>
              <p role="status" className="sr-only">
                Opening your lessons
              </p>
              <div
                className="skeleton"
                style={{ height: '2.5rem', maxWidth: '16rem' }}
              />
              <div className="skeleton" style={{ height: '6rem' }} />
              <div className="skeleton" style={{ height: '16rem' }} />
            </>
          )}
          {data && tab === 'today' && <Today {...data} {...actions} />}
          {data && tab === 'calendar' && <Calendar {...data} {...actions} />}
          {data && tab === 'students' && <Students {...data} {...actions} />}
          {data && tab === 'settings' && (
            <Settings
              profile={data.profile}
              saved={(part) =>
                setData(
                  (d) => d && { ...d, profile: { ...d.profile, ...part } }
                )
              }
              say={say}
              out={() => void out()}
            />
          )}
        </div>
      </div>
      {data && chosen && (
        <Lesson
          key={chosen._id}
          b={chosen}
          tz={data.profile.timeZone}
          change={actions.change}
          close={() => setOpen('')}
          from={data.profile.name}
        />
      )}
      {data && adding && (
        <AddLesson
          {...data}
          at={adding}
          change={actions.change}
          close={() => setAdding(null)}
        />
      )}
      <Toast said={said} close={hush} />
    </div>
  );
}
