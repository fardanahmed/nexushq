import { useState } from 'react';

// Some browsers refuse to copy, and those inside other apps may have no clipboard at all.
export default function Copy({
  text,
  label,
  className = 'btn line',
  copied,
}: {
  text: string;
  label: string;
  className?: string;
  copied?: () => void;
}) {
  const [state, setState] = useState<'copied' | 'failed'>();
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
      copied?.();
    } catch {
      setState('failed');
    }
  }
  return (
    <>
      <button className={className} type="button" onClick={() => void copy()}>
        {state === 'copied' ? 'Copied' : label}
      </button>
      {state === 'failed' && (
        <p className="error" role="alert">
          Could not copy. Press and hold the text to select it, then copy it.
        </p>
      )}
    </>
  );
}
