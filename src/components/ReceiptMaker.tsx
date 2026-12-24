import { useEffect, useMemo, useRef, useState } from 'react';
import { currencies, fullDay, money } from '../lib/format';
import ReceiptPicture from './ReceiptPicture';

const KEY = 'nexushq-receipt-from';
const two = (n: number) => String(n).padStart(2, '0');

// The form keeps its own values, so anything typed before this script was ready stays.
export default function ReceiptMaker() {
  const form = useRef<HTMLFormElement>(null);
  const [v, setV] = useState<Record<string, string>>({});
  const read = () =>
    setV(
      Object.fromEntries(new FormData(form.current!)) as Record<string, string>
    );

  useEffect(() => {
    const field = (name: string) =>
      form.current!.elements.namedItem(name) as HTMLInputElement;
    const now = new Date();
    field('from').value ||= localStorage.getItem(KEY) ?? '';
    field('what').value ||= now.toLocaleDateString('en-GB', {
      month: 'long',
      year: 'numeric',
    });
    field('date').value ||=
      `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
    read();
  }, []);

  const r = useMemo(() => {
    const amount = Number(v.amount);
    return {
      from: v.from?.trim() || 'Your name',
      student: v.student?.trim() || 'Your student',
      what: v.what?.trim() || 'January lessons',
      amount: money(amount > 0 ? amount : 12000, v.currency || 'PKR'),
      method: v.method || 'JazzCash',
      reference: v.reference?.trim(),
      date: v.date ? fullDay(v.date) : 'The day the money came',
      example: !(
        v.from?.trim() &&
        v.student?.trim() &&
        v.what?.trim() &&
        amount > 0 &&
        v.date
      ),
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
            <input name="date" type="date" required />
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
          localStorage.setItem(KEY, r.from);
          return true;
        }}
      />
    </div>
  );
}
