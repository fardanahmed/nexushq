import type { OpenWindow, Profile, SessionType } from '../lib/api';
import { currencies as common, zoneWords } from '../lib/format';

// The same fields are used while setting up and later in Settings.
export interface FieldProps {
  p: Profile;
  set: (part: Partial<Profile>) => void;
}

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
const names = new Intl.DisplayNames('en-GB', { type: 'currency' });
const currencies = [
  ...common,
  ...Intl.supportedValuesOf('currency').filter((c) => !common.includes(c)),
];

export function Lessons({ p, set }: FieldProps) {
  const change = (i: number, part: Partial<SessionType>) =>
    set({
      sessionTypes: p.sessionTypes.map((t, n) =>
        n === i ? { ...t, ...part } : t
      ),
    });
  return (
    <div className="stack">
      {p.sessionTypes.map((t, i) => (
        <div className="lesson" key={t._id ?? i}>
          <label>
            Lesson
            <input
              required
              maxLength={80}
              placeholder="Maths, class 9"
              value={t.title}
              onChange={(e) => change(i, { title: e.target.value })}
            />
          </label>
          <label>
            Length
            <select
              value={t.minutes}
              onChange={(e) => change(i, { minutes: Number(e.target.value) })}
            >
              {Array.from({ length: 16 }, (_, n) => (n + 1) * 15).map((m) => (
                <option key={m} value={m}>
                  {m} minutes
                </option>
              ))}
            </select>
          </label>
          <label>
            Price in {p.currency}
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={10000000}
              step={1}
              placeholder="0 is free"
              value={t.price || ''}
              onChange={(e) =>
                change(i, { price: e.target.valueAsNumber || 0 })
              }
            />
          </label>
          {p.sessionTypes.length > 1 && (
            <button
              className="link"
              type="button"
              onClick={() =>
                set({ sessionTypes: p.sessionTypes.filter((_, n) => n !== i) })
              }
            >
              Remove<span className="sr-only"> {t.title}</span>
            </button>
          )}
        </div>
      ))}
      <div className="between" style={{ alignItems: 'flex-end' }}>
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
          Add another lesson
        </button>
        <label>
          Currency
          <select
            value={p.currency}
            onChange={(e) => set({ currency: e.target.value })}
          >
            {currencies.map((c) => (
              <option key={c} value={c}>
                {c}, {names.of(c)}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}

export function Hours({ p, set }: FieldProps) {
  const change = (w: OpenWindow, part: Partial<OpenWindow>) =>
    set({ windows: p.windows.map((x) => (x === w ? { ...x, ...part } : x)) });
  return (
    <div className="stack">
      <ul className="hours">
        {order.map((d) => {
          const hours = p.windows.filter((w) => w.day === d);
          return (
            <li key={d}>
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
                  <div className="span" key={i}>
                    <input
                      type="time"
                      step={900}
                      required
                      aria-label={`${week[d]} from`}
                      value={w.start}
                      onChange={(e) => change(w, { start: e.target.value })}
                    />
                    <span>to</span>
                    <input
                      type="time"
                      step={900}
                      required
                      aria-label={`${week[d]} until`}
                      value={w.end}
                      onChange={(e) => change(w, { end: e.target.value })}
                    />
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
                    {i === hours.length - 1 && hours.length < 3 && (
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
                        Add hours<span className="sr-only"> on {week[d]}</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
      <label>
        Your time zone
        <select
          value={p.timeZone}
          onChange={(e) => set({ timeZone: e.target.value })}
        >
          {(zones.includes(p.timeZone) ? zones : [p.timeZone, ...zones]).map(
            (z) => (
              <option key={z} value={z}>
                {z === p.timeZone
                  ? `${zoneWords(new Date().toISOString(), z)} (${z})`
                  : z.replace(/_/g, ' ')}
              </option>
            )
          )}
        </select>
      </label>
    </div>
  );
}

export function Payment({ p, set }: FieldProps) {
  return (
    <div className="stack">
      <label>
        Your payment details
        <small>Only people who have booked can see this.</small>
        <textarea
          rows={4}
          maxLength={1000}
          value={p.payInstructions}
          placeholder={'JazzCash: 03xx xxxxxxx\nAccount name: your name'}
          onChange={(e) => set({ payInstructions: e.target.value })}
        />
      </label>
      <label>
        Hold an unpaid time for
        <select
          value={p.holdHours}
          onChange={(e) => set({ holdHours: Number(e.target.value) })}
        >
          {[...new Set([1, 2, 3, 6, 12, 24, 48, 72, p.holdHours])]
            .sort((a, b) => a - b)
            .map((h) => (
              <option key={h} value={h}>
                {h === 1 ? '1 hour' : `${h} hours`}
              </option>
            ))}
        </select>
      </label>
      <label>
        Meeting link (optional)
        <small>
          Zoom, Google Meet or similar. Students see it after you confirm their
          payment.
        </small>
        <input
          type="url"
          pattern="https://.*"
          title="Start with https://"
          maxLength={500}
          placeholder="https://"
          value={p.meetingLink}
          onChange={(e) => set({ meetingLink: e.target.value })}
        />
      </label>
    </div>
  );
}
