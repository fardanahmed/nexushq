import { useEffect, useState } from 'react';
import { ApiError, keep, kept, messageOf } from '../lib/api';
import { pushOff, pushOn, pushState, type Push } from '../lib/push';

const HIDDEN = 'nexushq-alerts-hidden';

const words: Record<Push, string> = {
  off: 'Get a message on this device when someone books, pays or cancels.',
  on: 'This device tells you when someone books, pays or cancels.',
  blocked:
    'Notifications are blocked for this site. Allow them in the site settings of your browser, then open this page again.',
  install:
    'On an iPhone or iPad: tap Share, then "Add to Home Screen". Open Till Paid from there, log in and turn notifications on.',
  none: 'This browser cannot show notifications. Chrome on a phone or a computer can.',
};

// `offer`: on Home, only while there is something to do, and it can be put away.
export default function Alerts({ offer }: { offer?: boolean }) {
  const [state, setState] = useState<Push | null>(null);
  const [away, setAway] = useState(() => !!offer && !!kept(HIDDEN));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    pushState().then(setState, () => setState('none'));
  }, []);

  if (!state || (offer && (away || (state !== 'off' && state !== 'install'))))
    return null;

  async function turn(change: () => Promise<Push>) {
    setBusy(true);
    setError('');
    try {
      setState(await change());
    } catch (e) {
      setError(
        e instanceof ApiError
          ? messageOf(e)
          : 'This browser did not allow it. Try again, or use Chrome.'
      );
    }
    setBusy(false);
  }

  const body = (
    <>
      <p>{words[state]}</p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {(offer || state === 'off' || state === 'on') && (
        <div className="actions">
          {state === 'off' && (
            <button
              className={`btn ${offer ? 'line' : ''}`}
              type="button"
              disabled={busy}
              aria-busy={busy}
              onClick={() => void turn(pushOn)}
            >
              Turn on notifications
            </button>
          )}
          {state === 'on' && (
            <button
              className="btn line"
              type="button"
              disabled={busy}
              aria-busy={busy}
              onClick={() => void turn(pushOff)}
            >
              Turn off
            </button>
          )}
          {offer && (
            <button
              className="link"
              type="button"
              onClick={() => {
                keep(HIDDEN, '1');
                setAway(true);
              }}
            >
              Not now
            </button>
          )}
        </div>
      )}
    </>
  );
  return offer ? (
    <div className="offer">{body}</div>
  ) : (
    <section className="card" id="notifications">
      <h2>Notifications</h2>
      {body}
    </section>
  );
}
