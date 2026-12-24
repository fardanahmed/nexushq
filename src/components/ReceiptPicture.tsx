import { useEffect, useRef, useState } from 'react';
import { whatsapp } from '../lib/format';
import {
  drawReceipt,
  receiptFonts,
  receiptText,
  type Receipt,
} from '../lib/receipt';

// The receipt as a picture, drawn on this device, with the ways to send it.
export default function ReceiptPicture({
  r,
  phone,
  ready = () => true,
}: {
  r: Receipt;
  phone?: string;
  // Asked before anything is sent, so a form can point at what is missing.
  ready?: () => boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [canShare, setCanShare] = useState(false);
  const [error, setError] = useState('');
  const text = receiptText(r);

  useEffect(() => {
    const probe = new File([''], 'receipt.png', { type: 'image/png' });
    setCanShare(!!navigator.canShare?.({ files: [probe] }));
  }, []);
  useEffect(() => {
    let current = true;
    const draw = () => current && ref.current && drawReceipt(ref.current, r);
    draw();
    // Once more when the page's own letters have arrived.
    void Promise.all(receiptFonts.map((f) => document.fonts.load(f))).then(
      draw,
      draw
    );
    return () => {
      current = false;
    };
  }, [r]);

  const picture = () =>
    new Promise<File>((resolve, reject) =>
      ref.current!.toBlob(
        (blob) =>
          blob
            ? resolve(
                new File(
                  [blob],
                  `receipt-${r.student.replace(/[^\p{L}\p{N}]+/gu, '-')}.png`,
                  { type: 'image/png' }
                )
              )
            : reject(new Error('no picture')),
        'image/png'
      )
    );
  async function send(how: (file: File) => unknown) {
    if (!ready()) return;
    setError('');
    try {
      await how(await picture());
    } catch (e) {
      // Closing the share menu is not a fault.
      if ((e as Error).name !== 'AbortError')
        setError('That did not work here. Take a screenshot of the receipt.');
    }
  }

  return (
    <div className="stack">
      <canvas
        className="receipt-picture"
        ref={ref}
        role="img"
        aria-label={r.example ? 'An example of a fee receipt' : text}
      />
      <div className="actions">
        {canShare && (
          <button
            className="btn"
            type="button"
            onClick={() =>
              void send((file) => navigator.share({ files: [file] }))
            }
          >
            Share the receipt
          </button>
        )}
        <button
          className={canShare ? 'btn line' : 'btn'}
          type="button"
          onClick={() =>
            void send((file) => {
              const a = document.createElement('a');
              a.href = URL.createObjectURL(file);
              a.download = file.name;
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
            })
          }
        >
          Save as a picture
        </button>
        <a
          className="btn line"
          href={r.example ? 'https://wa.me/' : whatsapp(text, phone)}
          onClick={(e) => {
            if (!ready()) e.preventDefault();
          }}
        >
          Send as text on WhatsApp
        </a>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
