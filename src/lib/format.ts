import type { Status } from './api';

const LOCALE = 'en-GB';
export const money = (price: number, currency: string) =>
  price === 0
    ? 'Free'
    : new Intl.NumberFormat(LOCALE, {
        style: 'currency',
        currency,
        maximumFractionDigits: 0,
        currencyDisplay: 'code',
      }).format(price);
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
// 2027-01-04, the date where the clock is. Sorts and compares as text.
export const dateKey = (at: string | Date, timeZone?: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date(at));
export const length = (minutes: number) =>
  minutes < 60
    ? `${minutes} minutes`
    : minutes === 60
      ? '1 hour'
      : minutes % 60
        ? `${Math.floor(minutes / 60)} h ${minutes % 60} min`
        : `${minutes / 60} hours`;
export const zoneName = (timeZone: string) =>
  timeZone.replace(/^.*\//, '').replace(/_/g, ' ');

export const statusText: Record<Status, string> = {
  held: 'Waiting for payment',
  sent: 'Check the payment',
  confirmed: 'Confirmed',
  cancelled: 'Cancelled',
  expired: 'Not paid in time',
};

// A phone number as WhatsApp wants it: digits with the country code. Pakistani numbers are often written 03xx.
export const whatsapp = (text: string, phone = '') => {
  const digits = phone
    .replace(/\D/g, '')
    .replace(/^00/, '')
    .replace(/^0(?=3\d{9}$)/, '92');
  return `https://wa.me/${digits.length >= 10 ? digits : ''}?text=${encodeURIComponent(text)}`;
};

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
