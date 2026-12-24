import { useState } from 'react';
import { whatsapp } from '../lib/format';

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
  const [copied, setCopied] = useState(false);
  return (
    <div className="stack">
      <p>
        If you forget your password, this code lets you set a new one. We show
        it only now, so save it, and share it with nobody.
      </p>
      <output className="code" aria-label="Your recovery code">
        {code}
      </output>
      <div className="actions">
        <a
          className="btn line"
          target="_blank"
          rel="noopener"
          href={whatsapp(`My NexusHQ recovery code: ${code}`)}
        >
          Send it to myself on WhatsApp
        </a>
        <button
          className="btn line"
          type="button"
          onClick={() =>
            navigator.clipboard.writeText(code).then(
              () => setCopied(true),
              () => setCopied(false)
            )
          }
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <button className="btn wide" type="button" onClick={done}>
        {next}
      </button>
    </div>
  );
}
