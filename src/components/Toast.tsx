import { useEffect, useState } from 'react';
import Icon from './Icon';

// Money that came in: how much, the receipt as a ready message, and the way back.
export interface Paid {
  amount: string;
  receipt: string;
  undo?: () => void;
}
export interface Said {
  text: string;
  paid?: Paid;
}

// The bar at the bottom that says what just happened.
export default function Toast({
  said,
  close,
}: {
  said: Said | null;
  close: () => void;
}) {
  // It waits while someone points at it or has the keyboard in it.
  const [held, setHeld] = useState(false);
  useEffect(() => setHeld(false), [said]);
  useEffect(() => {
    if (!said || held) return;
    const timer = setTimeout(close, said.paid ? 12_000 : 4000);
    return () => clearTimeout(timer);
  }, [said, held, close]);

  return (
    <div
      className={`toast ${said?.paid ? 'money' : ''}`}
      role="status"
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      {said?.paid ? (
        <>
          <Icon name="check" />
          <div>
            <p className="big">{said.paid.amount} received</p>
            <p>{said.text}</p>
          </div>
          <div className="actions">
            <a className="btn" href={said.paid.receipt}>
              Send a receipt
            </a>
            {said.paid.undo && (
              <button className="link" type="button" onClick={said.paid.undo}>
                Undo
              </button>
            )}
          </div>
        </>
      ) : (
        said?.text
      )}
    </div>
  );
}
