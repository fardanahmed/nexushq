import { useState } from 'react';
import {
  api,
  messageOf,
  type OpenWindow,
  type Profile,
  type SessionType,
} from '../lib/api';

const week = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
const order = [1, 2, 3, 4, 5, 6, 0];
const zones = Intl.supportedValuesOf('timeZone');

export default function Settings({
  profile,
  saved,
}: {
  profile: Profile;
  saved: (p: Profile) => void;
}) {
  const [p, setP] = useState(() => ({
    ...profile,
    sessionTypes: profile.sessionTypes.length
      ? profile.sessionTypes
      : [{ title: 'One hour lesson', minutes: 60, price: 0 }],
  }));
  const [state, setState] = useState('');
  const [error, setError] = useState('');
  const set = (part: Partial<typeof p>) => {
    setP({ ...p, ...part });
    setState('');
  };
  const setType = (i: number, part: Partial<SessionType>) =>
    set({
      sessionTypes: p.sessionTypes.map((t, n) =>
        n === i ? { ...t, ...part } : t
      ),
    });
  const setWindow = (w: OpenWindow, part: Partial<OpenWindow>) =>
    set({ windows: p.windows.map((x) => (x === w ? { ...x, ...part } : x)) });

  async function save(e: React.SyntheticEvent) {
    e.preventDefault();
    setError('');
    setState('Saving');
    try {
      saved(
        await api<Profile>('/coach/profile', {
          method: 'PUT',
          body: p,
          signedIn: true,
        })
      );
      setState('Saved');
    } catch (err) {
      setState('');
      setError(messageOf(err));
    }
  }

  return (
    <form className="stack settings" onSubmit={save}>
      <fieldset>
        <legend>What you offer</legend>
        {p.sessionTypes.map((t, i) => (
          <div className="row" key={t._id ?? i}>
            <label className="grow">
              Session
              <input
                required
                maxLength={80}
                value={t.title}
                onChange={(e) => setType(i, { title: e.target.value })}
              />
            </label>
            <label>
              Minutes
              <input
                type="number"
                required
                min={15}
                max={240}
                step={15}
                value={t.minutes}
                onChange={(e) =>
                  setType(i, { minutes: e.target.valueAsNumber || 0 })
                }
              />
            </label>
            <label>
              Price
              <input
                type="number"
                required
                min={0}
                max={10000000}
                step={1}
                value={t.price}
                onChange={(e) =>
                  setType(i, { price: e.target.valueAsNumber || 0 })
                }
              />
            </label>
            <button
              className="link"
              type="button"
              onClick={() =>
                set({ sessionTypes: p.sessionTypes.filter((_, n) => n !== i) })
              }
            >
              Remove<span className="sr-only"> {t.title}</span>
            </button>
          </div>
        ))}
        <div className="row">
          <button
            className="btn line"
            type="button"
            disabled={p.sessionTypes.length >= 10}
            onClick={() =>
              set({
                sessionTypes: [
                  ...p.sessionTypes,
                  { title: '', minutes: 60, price: 0 },
                ],
              })
            }
          >
            Add a session
          </button>
          <label>
            Currency
            <input
              required
              pattern="[A-Z]{3}"
              maxLength={3}
              value={p.currency}
              onChange={(e) => set({ currency: e.target.value.toUpperCase() })}
            />
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>When you are open</legend>
        {order.map((d) => {
          const hours = p.windows.filter((w) => w.day === d);
          return (
            <div className="open" key={d}>
              <label className="tick">
                <input
                  type="checkbox"
                  checked={!!hours.length}
                  onChange={(e) =>
                    set({
                      windows: e.target.checked
                        ? [
                            ...p.windows,
                            { day: d, start: '16:00', end: '20:00' },
                          ]
                        : p.windows.filter((w) => w.day !== d),
                    })
                  }
                />
                {week[d]}
              </label>
              <div>
                {hours.map((w, i) => (
                  <div className="row" key={i}>
                    <label>
                      <span className="sr-only">{week[d]} from</span>
                      <input
                        type="time"
                        step={900}
                        required
                        value={w.start}
                        onChange={(e) =>
                          setWindow(w, { start: e.target.value })
                        }
                      />
                    </label>
                    <span>to</span>
                    <label>
                      <span className="sr-only">{week[d]} until</span>
                      <input
                        type="time"
                        step={900}
                        required
                        value={w.end}
                        onChange={(e) => setWindow(w, { end: e.target.value })}
                      />
                    </label>
                    {i > 0 && (
                      <button
                        className="link"
                        type="button"
                        onClick={() =>
                          set({ windows: p.windows.filter((x) => x !== w) })
                        }
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
                {hours.length > 0 && hours.length < 3 && (
                  <button
                    className="link"
                    type="button"
                    onClick={() =>
                      set({
                        windows: [
                          ...p.windows,
                          { day: d, start: '20:00', end: '21:00' },
                        ],
                      })
                    }
                  >
                    Add more hours<span className="sr-only"> on {week[d]}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
        <label>
          Your time zone
          <select
            value={p.timeZone}
            onChange={(e) => set({ timeZone: e.target.value })}
          >
            {(zones.includes(p.timeZone) ? zones : [p.timeZone, ...zones]).map(
              (z) => (
                <option key={z}>{z}</option>
              )
            )}
          </select>
        </label>
      </fieldset>

      <fieldset>
        <legend>How clients pay you</legend>
        <label>
          Payment details, shown only to people who have booked
          <textarea
            rows={4}
            maxLength={1000}
            value={p.payInstructions}
            placeholder={'JazzCash: your number\nBank: IBAN and account name'}
            onChange={(e) => set({ payInstructions: e.target.value })}
          />
        </label>
        <label>
          Hours to hold an unpaid time
          <input
            type="number"
            required
            min={1}
            max={72}
            value={p.holdHours}
            onChange={(e) => set({ holdHours: e.target.valueAsNumber || 1 })}
          />
        </label>
        <label>
          Meeting link, shown after you confirm
          <input
            type="url"
            pattern="https://.*"
            maxLength={500}
            placeholder="https://"
            value={p.meetingLink}
            onChange={(e) => set({ meetingLink: e.target.value })}
          />
        </label>
      </fieldset>

      <fieldset>
        <legend>Your page</legend>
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
            value={p.headline}
            onChange={(e) => set({ headline: e.target.value })}
          />
        </label>
        <label>
          Page address: nexushq.tech/book/
          <input
            required
            minLength={3}
            maxLength={40}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            value={p.slug}
            onChange={(e) => set({ slug: e.target.value.toLowerCase() })}
          />
        </label>
      </fieldset>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button className="btn">Save settings</button>
        <span role="status">{state}</span>
      </div>
    </form>
  );
}
