import { whatsapp } from '../lib/format';
import Copy from './Copy';

export default function Share({ slug }: { slug: string }) {
  const url = `${location.origin}/book/${slug}/`;
  return (
    <div className="stack">
      <p className="address">
        <a href={url}>{url.replace(/^https?:\/\/(www\.)?/, '')}</a>
      </p>
      <div className="actions">
        <a
          className="btn"
          href={whatsapp(`Book a lesson with me here: ${url}`)}
        >
          Share on WhatsApp
        </a>
        <Copy text={url} label="Copy the link" />
      </div>
    </div>
  );
}
