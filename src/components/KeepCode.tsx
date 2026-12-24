import { useState } from 'react';
import { whatsapp } from '../lib/format';
import Copy from './Copy';

// The API stores only a hash of this code, so this is the one time anyone can read it.
export default function KeepCode({
  code,
  next,
  done,
}: {
  code: string;
  next: string;
  done: () => void;
}) {
  const [saved, setSaved] = useState(false);
  return (
    <div className="stack">
      <p>
        This code sets a new password if you forget yours. We show it once and
        cannot send it again. Save it now and give it to nobody.
      </p>
      <output className="code" aria-label="Your recovery code">
        {code}
      </output>
      <div className="actions">
        <a
          className="btn"
          target="_blank"
          rel="noopener"
          href={whatsapp(`My Till Paid recovery code: ${code}`)}
          onClick={() => setSaved(true)}
        >
          Send it to myself on WhatsApp
        </a>
      </div>
      <p className="quiet">
        WhatsApp opens your chats. Pick your own name, marked (You).
      </p>
      <div className="actions">
        <Copy text={code} label="Copy the code" copied={() => setSaved(true)} />
      </div>
      <button
        className={`btn wide ${saved ? '' : 'line'}`}
        type="button"
        onClick={done}
      >
        {next}
      </button>
    </div>
  );
}
