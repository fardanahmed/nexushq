import { useEffect, useRef, useState } from 'react';

const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const fullDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const hours = ['4 pm', '5 pm', '6 pm', '7 pm'];
// Made-up students. Key: day index, hour index. A height means paid, 0 means waiting.
const booked: Record<string, [string, number]> = {
  '0-0': ['Hira', 0.5],
  '0-2': ['Omar', 0.44],
  '1-1': ['Zain', 0.64],
  '2-0': ['Hira', 0.5],
  '2-3': ['Mina', 0],
  '3-1': ['Omar', 0.44],
  '4-0': ['Ali', 0.78],
  '4-2': ['Zain', 0.64],
};

export default function Timetable() {
  const board = useRef<HTMLDivElement>(null);
  const answer = useRef<HTMLDivElement>(null);
  const [pick, setPick] = useState('');
  const [step, setStep] = useState<'pick' | 'held' | 'sent' | 'paid'>('pick');
  const [d, h] = pick.split('-').map(Number);
  const when = pick ? `${fullDays[d]} at ${hours[h]}` : '';

  // On a phone the answer stands below the screen.
  useEffect(() => {
    if (pick) answer.current?.scrollIntoView({ block: 'nearest' });
  }, [pick, step]);

  function lean(e: React.PointerEvent<HTMLDivElement>) {
    if (
      e.pointerType !== 'mouse' ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    // Still while the pointer is on a free time, so a click never misses it.
    if ((e.target as Element).tagName === 'BUTTON') return;
    const r = e.currentTarget.getBoundingClientRect();
    board.current?.style.setProperty(
      '--rz',
      `${-30 + ((e.clientX - r.left) / r.width - 0.5) * 10}deg`
    );
    board.current?.style.setProperty(
      '--rx',
      `${50 - ((e.clientY - r.top) / r.height - 0.5) * 8}deg`
    );
  }

  return (
    <div className="scene">
      <p className="hint">Tap a free time to try it.</p>
      <div className="stage" onPointerMove={lean}>
        <div
          className="board"
          ref={board}
          role="group"
          aria-label="A tutor's week. Pick a free time to try a booking."
        >
          <div className="slab" />
          {hours.map((hour, hi) => [
            <span className="tag" key={hour}>
              {hour}
            </span>,
            ...days.map((x, di) => {
              const key = `${di}-${hi}`;
              const mine = key === pick;
              const b = mine
                ? (['Sam', step === 'paid' ? 0.7 : 0] as const)
                : booked[key];
              return (
                <div className="spot" key={x + hour}>
                  {b ? (
                    <div
                      className={`cube ${b[1] ? 'is-paid' : 'is-waiting'}`}
                      style={
                        {
                          '--tall': b[1],
                          '--wait': mine ? '0s' : `${0.15 + (di + hi) * 0.08}s`,
                        } as React.CSSProperties
                      }
                    >
                      <i className="b" />
                      <i className="c" />
                      <i className="a">{b[0]}</i>
                    </div>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Book ${fullDays[di]} at ${hour}`}
                      onClick={() => {
                        setPick(key);
                        setStep('held');
                      }}
                    />
                  )}
                </div>
              );
            }),
          ])}
          <span />
          {days.map((x) => (
            <span className="tag" key={x}>
              {x}
            </span>
          ))}
        </div>
      </div>

      <div className="receipt" aria-live="polite" ref={answer}>
        <div className={step === 'pick' ? 'line' : 'slip'}>
          {step === 'pick' && (
            <p className="key">
              <b>Tap a free time to try it.</b>
              <span style={{ '--c': '#a9e6cb' } as React.CSSProperties}>
                Waiting for payment
              </span>
              <span style={{ '--c': 'var(--leaf)' } as React.CSSProperties}>
                Paid
              </span>
            </p>
          )}
          {step === 'held' && (
            <>
              <p>
                <b>Sam wants {when}.</b> The time is held, so nobody else can
                take it.
              </p>
              <button
                className="btn"
                type="button"
                onClick={() => setStep('sent')}
              >
                Pay as Sam
              </button>
            </>
          )}
          {step === 'sent' && (
            <>
              <p>
                <b>Sam sent Rs 2,500 by JazzCash, ID 4471.</b> You check your
                own app. It's there.
              </p>
              <button
                className="btn paid"
                type="button"
                onClick={() => setStep('paid')}
              >
                Payment received
              </button>
            </>
          )}
          {step === 'paid' && (
            <>
              <p>
                <b>{when} is booked and paid.</b> Sam now sees your meeting
                link.
              </p>
              <button
                className="btn line"
                type="button"
                onClick={() => {
                  setPick('');
                  setStep('pick');
                }}
              >
                Try another time
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
