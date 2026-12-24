import type { CoachBooking, MonthlyStudent } from './api';
import { owing } from './fees.ts';
import { clock24, dateKey, statusText } from './format.ts';

// A spreadsheet runs a cell that starts like this, and students type their own names. Some split cells at a semicolon.
const cell = (value: string | number) => {
  const safe = String(value).replace(/(^|;)(?=\s*[=+\-@])/g, "$1'");
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

// Every lesson and every month, newest first, as a file that Excel and Google Sheets open.
export function sheet(o: {
  bookings: CoachBooking[];
  monthly: MonthlyStudent[];
  timeZone: string;
}) {
  const today = dateKey(new Date(), o.timeZone);
  const rows = [
    ...o.bookings.map((b) => [
      dateKey(b.start, o.timeZone),
      clock24(b.start, o.timeZone),
      b.client.name,
      b.client.phone,
      b.client.email,
      b.title,
      b.price,
      b.currency,
      statusText[b.status] + (b.missed ? ', did not come' : ''),
      b.reference,
      b.note,
    ]),
    ...o.monthly.flatMap((s) =>
      [
        ...s.paid.map((p) => [p.month, p.amount, 'Paid'] as const),
        ...owing(s, today).map((m) => [m, s.fee, 'Not paid'] as const),
      ].map(([month, amount, status]) => [
        month,
        '',
        s.name,
        s.phone,
        '',
        'Monthly fee',
        amount,
        s.currency,
        status,
        '',
        '',
      ])
    ),
  ].sort((a, b) => String(b[0]).localeCompare(String(a[0])));
  const head =
    'Date,Time,Student,WhatsApp,Email,For,Amount,Currency,Status,Payment ID,Note';
  // The first character tells Excel that this is UTF-8, so Urdu names stay readable.
  return `\ufeff${[head, ...rows.map((r) => r.map(cell).join(','))].join('\r\n')}\r\n`;
}

export const save = (file: File) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
};
