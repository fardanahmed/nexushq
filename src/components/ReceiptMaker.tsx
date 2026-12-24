import { useEffect, useMemo, useRef, useState } from 'react';
import { keep, kept } from '../lib/api';
import { currencies, fullDay, money } from '../lib/format';
import ReceiptPicture from './ReceiptPicture';

const KEY = 'nexushq-receipt-from';
const two = (n: number) => String(n).padStart(2, '0');

// The form keeps its own values, so anything typed before this script was ready stays.
export default function ReceiptMaker() {
  const form = useRef<HTMLFormElement>(null);
  const [v, setV] = useState<Record<string, string>>({});
  // What a field refuses counts as empty, so it never gets onto a receipt.
  const read = () =>
    setV(
      Object.fromEntries(
        ([...form.current!.elements] as HTMLInputElement[]).map((f) => [
          f.name,
          f.validity.valid ? f.value.trim() : '',
        ])
      )
    );

  useEffect(() => {
    const field = (name: string) =>
      form.current!.elements.namedItem(name) as HTMLInputElement;
    const now = new Date();
    field('from').value ||= kept(KEY) ?? '';
    field('what').value ||= now.toLocaleDateString('en-GB', {
      month: 'long',
      year: 'numeric',
    });
    field('date').value ||=
      `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
    read();
  }, []);

  const r = useMemo(() => {
    return {
      from: v.from || 'Your name',
      student: v.student || 'Your student',
      what: v.what || 'January lessons',
      amount: money(Number(v.amount) || 12000, v.currency || 'PKR'),
      method: v.method || 'JazzCash',
      reference: v.reference,
      date: v.date ? fullDay(v.date) : 'The day the money came',
      example: !(v.from && v.student && v.what && v.amount && v.date),
    };
  }, [v]);

  return (
    <div className="maker">
      <form
        className="stack"
        ref={form}
        onChange={read}
        onSubmit={(e) => e.preventDefault()}
        autoComplete="off"
      >
        <label>
          Your name or academy
          <input name="from" required maxLength={80} pattern=".*\S.*" />
        </label>
        <label>
          Student
          <input name="student" required maxLength={80} pattern=".*\S.*" />
        </label>
        <label>
          What the fee is for
          <input name="what" required maxLength={80} pattern=".*\S.*" />
        </label>
        <div className="pair">
          <label>
            Amount
            <input
              name="amount"
              type="number"
              inputMode="numeric"
              required
              min={1}
              max={10000000}
              step={1}
            />
          </label>
          <label>
            Currency
            <select name="currency">
              {currencies.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="pair">
          <label>
            Paid by
            <select name="method">
              {[
                'JazzCash',
                'Easypaisa',
                'Raast',
                'Bank transfer',
                'Cash',
                'Card',
              ].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <label>
            Date
            <input
              name="date"
              type="date"
              required
              min="2000-01-01"
              max="2099-12-31"
            />
          </label>
        </div>
        <label>
          Transaction ID (optional)
          <input name="reference" maxLength={60} />
        </label>
      </form>
      <ReceiptPicture
        r={r}
        ready={() => {
          if (!form.current!.reportValidity()) return false;
          keep(KEY, r.from);
          return true;
        }}
      />
    </div>
  );
}
