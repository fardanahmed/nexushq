import { useState } from 'react';
import Stroke from './Stroke';

const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const fullDays = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
const hours = ['4 pm', '5 pm', '6 pm', '7 pm'];
// Made-up students. Key: day index, hour index.
const booked: Record<string, { name: string; ink: boolean }> = {
  '0-0': { name: 'Hira', ink: true },
  '0-2': { name: 'Omar', ink: true },
  '1-1': { name: 'Zain', ink: true },
  '2-0': { name: 'Hira', ink: true },
  '2-3': { name: 'Mina', ink: false },
  '3-1': { name: 'Omar', ink: true },
  '4-2': { name: 'Zain', ink: true },
  '5-0': { name: 'Ali', ink: true },
};

export default function Demo() {
  const [pick, setPick] = useState('');
  const [step, setStep] = useState<'pick' | 'held' | 'sent' | 'paid'>('pick');
  const [d, h] = pick.split('-').map(Number);
  const when = pick ? `${fullDays[d]} at ${hours[h]}` : '';

  return (
    <div className="demo">
      <table className="week">
        <caption className="sr-only">
          A tutor's week. Pick a free time to try a booking.
        </caption>
        <thead>
          <tr>
            <td></td>
            {days.map((x) => (
              <th key={x} scope="col">
                {x}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {hours.map((hour, hi) => (
            <tr key={hour}>
              <th scope="row">{hour}</th>
              {days.map((x, di) => {
                const key = `${di}-${hi}`;
                const mine = key === pick;
                const b = mine
                  ? { name: 'Sam', ink: step === 'paid' }
                  : booked[key];
                return (
                  <td key={x}>
                    {b ? (
                      <div
                        className={`block ${b.ink ? 'is-ink' : ''}`}
                        style={
                          {
                            '--wait': mine
                              ? '0s'
                              : `${0.2 + (di + hi) * 0.07}s`,
                          } as React.CSSProperties
                        }
                      >
                        <Stroke ink={b.ink} />
                        <span>{b.name}</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setPick(key);
                          setStep('held');
                        }}
                        aria-label={`Book ${fullDays[di]} at ${hour}`}
                      />
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="slip" aria-live="polite">
        {step === 'pick' && (
          <p>
            <b>Try it.</b> Pick a free time, the way a student would.
          </p>
        )}
        {step === 'held' && (
          <>
            <p>
              Sam wants <b>{when}</b>. It is pencilled in, so nobody else can
              take it.
            </p>
            <button
              className="btn"
              type="button"
              onClick={() => setStep('sent')}
            >
              Send Sam's payment
            </button>
          </>
        )}
        {step === 'sent' && (
          <>
            <p>
              Sam sent <b>Rs 2,500</b> by JazzCash, reference <b>4471</b>. You
              look in your own JazzCash app.
            </p>
            <button
              className="btn"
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
              <b>{when} is in ink.</b> Sam's page now shows the meeting link.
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
  );
}
