import { useEffect, useState } from 'react';
import { api, ApiError, messageOf, session, type Profile } from '../lib/api';
import { Hours, Lessons, Payment } from './Fields';
import Share from './Share';

const steps = [
  {
    title: 'What do you teach?',
    hint: 'Add each kind of lesson you sell. You can change this later.',
  },
  {
    title: 'When are you free?',
    hint: 'Students can only book inside these hours.',
  },
  {
    title: 'How do students pay you?',
    hint: 'Write it the way you would send it on WhatsApp.',
  },
];
const local: Record<string, string> = {
  'Asia/Karachi': 'PKR',
  'Asia/Dhaka': 'BDT',
  'Asia/Kolkata': 'INR',
  'Asia/Calcutta': 'INR',
  'Asia/Dubai': 'AED',
  'Asia/Riyadh': 'SAR',
  'Europe/London': 'GBP',
};

export default function Setup() {
  const [p, setP] = useState<Profile | null>(null);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!session.get()) return location.replace('/signup/');
    api<Profile>('/coach/profile', { signedIn: true }).then(
      (me) => {
        if (me.sessionTypes.length && me.windows.length)
          return location.replace('/app/');
        const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        setP({
          ...me,
          timeZone,
          currency: local[timeZone] ?? me.currency,
          sessionTypes: me.sessionTypes.length
            ? me.sessionTypes
            : [{ title: '', minutes: 60, price: 0 }],
          windows: me.windows.length
            ? me.windows
            : [1, 2, 3, 4, 5].map((day) => ({
                day,
                start: '16:00',
                end: '20:00',
              })),
        });
      },
      (e) => {
        if (e instanceof ApiError && e.status === 401) {
          session.clear();
          location.replace('/login/');
        } else setError(messageOf(e));
      }
    );
  }, []);

  if (!p)
    return (
      <div className="setup stack">
        {error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : (
          <>
            <p role="status" className="sr-only">
              Opening your page
            </p>
            <div className="skeleton" />
            <div className="skeleton" style={{ height: '14rem' }} />
          </>
        )}
      </div>
    );

  const set = (part: Partial<Profile>) => {
    setError('');
    setP({ ...p, ...part });
  };

  async function next(e: React.SyntheticEvent) {
    e.preventDefault();
    if (step === 1 && !p!.windows.length)
      return setError('Pick at least one day.');
    // Saved once, at the end: a half-finished page never goes live.
    if (step === 2) {
      setBusy(true);
      try {
        setP(
          await api<Profile>('/coach/profile', {
            method: 'PUT',
            body: p,
            signedIn: true,
          })
        );
      } catch (err) {
        setError(messageOf(err));
        setBusy(false);
        return;
      }
      setBusy(false);
    }
    setStep(step + 1);
    scrollTo(0, 0);
  }

  if (step === 3)
    return (
      <div className="setup stack">
        <h1>Your page is ready</h1>
        <p className="lede">
          Send this link to your students. It works on any phone.
        </p>
        <div className="card">
          <Share slug={p.slug} />
        </div>
        <p>
          <a className="btn line" href="/app/">
            Go to your lessons
          </a>
        </p>
      </div>
    );

  return (
    <form className="setup stack" onSubmit={next}>
      <ol className="progress" aria-hidden="true">
        {steps.map((s, i) => (
          <li key={s.title} className={i <= step ? 'done' : ''} />
        ))}
      </ol>
      <div>
        <p className="quiet">
          Step {step + 1} of {steps.length}
        </p>
        <h1>{steps[step].title}</h1>
        <p style={{ marginTop: '0.5rem' }}>{steps[step].hint}</p>
      </div>
      {step === 0 && <Lessons p={p} set={set} />}
      {step === 1 && <Hours p={p} set={set} />}
      {step === 2 && <Payment p={p} set={set} />}
      {step === 2 && !p.payInstructions.trim() && (
        <p className="note">
          Without payment details, students have to ask you how to pay.
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        {step > 0 && (
          <button
            className="btn line"
            type="button"
            onClick={() => setStep(step - 1)}
          >
            Back
          </button>
        )}
        <button className="btn" disabled={busy} aria-busy={busy}>
          {step < 2 ? 'Next' : busy ? 'Making your page' : 'Make my page'}
        </button>
      </div>
    </form>
  );
}
