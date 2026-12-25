import type { Status } from './api';

const LOCALE = 'en-GB';
export const DAY = 86_400_000;
// The ones our tutors use most.
export const currencies = [
  'PKR',
  'BDT',
  'INR',
  'AED',
  'SAR',
  'USD',
  'GBP',
  'EUR',
];
export const money = (price: number, currency: string) =>
  price === 0
    ? 'Free'
    : new Intl.NumberFormat(LOCALE, {
        style: 'currency',
        currency,
        maximumFractionDigits: 0,
        currencyDisplay: 'code',
      }).format(price);
// A lesson that a monthly fee covers has no price of its own.
export const price = (b: {
  price: number;
  currency: string;
  monthly?: boolean;
}) => (b.monthly ? 'covered by the monthly fee' : money(b.price, b.currency));
export const time = (at: string | Date, timeZone?: string) =>
  new Intl.DateTimeFormat(LOCALE, {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone,
  }).format(new Date(at));
export const day = (at: string | Date, timeZone?: string) =>
  new Intl.DateTimeFormat(LOCALE, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone,
  }).format(new Date(at));
export const shortDay = (at: string | Date, timeZone?: string) =>
  new Intl.DateTimeFormat(LOCALE, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone,
  }).format(new Date(at));
// "5 January 2027", from a date written like 2027-01-05.
export const fullDay = (key: string) =>
  new Intl.DateTimeFormat(LOCALE, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(Date.parse(`${key}T12:00:00Z`));
// 2027-01-04, the date where the clock is. Sorts and compares as text.
export const dateKey = (at: string | Date, timeZone?: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date(at));
// The Monday of a week, from noon UTC on one of its days. Noon keeps the date right when clocks change.
export const mondayOf = (noon: number) =>
  noon - ((new Date(noon).getUTCDay() + 6) % 7) * DAY;
export const length = (minutes: number) =>
  minutes < 60
    ? `${minutes} minutes`
    : minutes === 60
      ? '1 hour'
      : minutes % 60
        ? `${Math.floor(minutes / 60)} h ${minutes % 60} min`
        : `${minutes / 60} hours`;
// "Pakistan Standard Time", for messages to someone whose clock may differ.
export const zoneWords = (at: string, timeZone: string) =>
  new Intl.DateTimeFormat(LOCALE, { timeZone, timeZoneName: 'long' })
    .formatToParts(new Date(at))
    .find((p) => p.type === 'timeZoneName')!.value;

export const zoneName = (timeZone: string) =>
  timeZone.replace(/^.*\//, '').replace(/_/g, ' ');

export const statusText: Record<Status, string> = {
  held: 'Waiting for payment',
  sent: 'Check the payment',
  confirmed: 'Confirmed',
  cancelled: 'Cancelled',
  expired: 'Not paid in time',
};

// For a row on a phone, where the date or the name says the rest.
export const statusShort: Record<Status, string> = {
  ...statusText,
  held: 'Waiting',
  sent: 'To check',
  expired: 'Not paid',
};

// Not cancelled, and not run out before it was paid.
export const isLive = (b: { status: Status }) =>
  b.status !== 'cancelled' && b.status !== 'expired';

// The colour and the words for a lesson. One that the student missed has its own.
export const state = (b: { status: Status; missed?: boolean }) =>
  b.missed && b.status === 'confirmed'
    ? { tone: 'missed', text: 'Did not come', short: 'Missed' }
    : {
        tone: b.status,
        text: statusText[b.status],
        short: statusShort[b.status],
      };

// Next to Urdu letters, "0300 1234567" is shown with its halves swapped. Without the space it stays one number.
export const wholeNumbers = (text: string) =>
  /[\u0590-\u08ff]/.test(text)
    ? text.replace(/(\d)[ \u00a0]+(?=\d)/g, '$1')
    : text;

// The last day the API takes for a lesson is almost two years away.
export const latest = (timeZone: string) =>
  dateKey(new Date(Date.now() + 700 * DAY), timeZone);

// A phone number as WhatsApp wants it: digits with the country code. Pakistani numbers are often written 03xx.
export const chatNumber = (phone = '') => {
  const digits = phone
    .replace(/\D/g, '')
    .replace(/^00/, '')
    .replace(/^0(?=3\d{9}$)/, '92');
  return digits.length >= 10 ? digits : '';
};
export const whatsapp = (text: string, phone = '') =>
  `https://wa.me/${chatNumber(phone)}?text=${encodeURIComponent(text)}`;

// A date and a wall-clock time in a time zone, as a moment. Null when the clocks skip that time.
export const moment = (date: string, clock: string, timeZone: string) => {
  const wall = Date.parse(`${date}T${clock}:00Z`);
  const shown = (at: number) =>
    Date.parse(
      `${dateKey(new Date(at), timeZone)}T${clock24(at, timeZone)}:00Z`
    );
  const guess = wall - (shown(wall) - wall);
  const at = wall - (shown(guess) - guess);
  return shown(at) === wall ? new Date(at).toISOString() : null;
};
// 17:30, the time where the clock is.
export const clock24 = (at: string | number, timeZone?: string) =>
  new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  }).format(new Date(at));

const stamp = (at: number) =>
  new Date(at).toISOString().replace(/[-:]|\.\d{3}/g, '');
export const googleCalendar = (o: {
  title: string;
  start: string;
  minutes: number;
  details: string;
}) => {
  const start = Date.parse(o.start);
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: 'TEMPLATE',
    text: o.title,
    dates: `${stamp(start)}/${stamp(start + o.minutes * 60_000)}`,
    details: o.details,
  })}`;
};
