import { useState } from 'react';
import { whatsapp } from '../lib/format';

export default function Share({ slug }: { slug: string }) {
  const [copied, setCopied] = useState(false);
  const url = `${location.origin}/book/${slug}/`;
  return (
    <div className="stack">
      <p className="address">
        <a href={url}>{url.replace(/^https?:\/\/(www\.)?/, '')}</a>
      </p>
      <div className="actions">
        <button
          className="btn"
          type="button"
          onClick={() =>
            navigator.clipboard.writeText(url).then(
              () => setCopied(true),
              () => setCopied(false)
            )
          }
        >
          {copied ? 'Copied' : 'Copy the link'}
        </button>
        <a
          className="btn line"
          href={whatsapp(`Book a lesson with me here: ${url}`)}
        >
          Share on WhatsApp
        </a>
      </div>
    </div>
  );
}
