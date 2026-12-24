import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  dateKey,
  googleCalendar,
  length,
  money,
  whatsapp,
  moment,
  wholeNumbers,
} from '../src/lib/format.ts';

test('money, length and dates read the way people write them', () => {
  assert.equal(money(0, 'PKR'), 'Free');
  assert.equal(money(2500, 'PKR').replace(/\s/g, ' '), 'PKR 2,500');
  assert.equal(length(45), '45 minutes');
  assert.equal(length(60), '1 hour');
  assert.equal(length(90), '1 h 30 min');
  assert.equal(length(120), '2 hours');
  assert.equal(dateKey('2027-01-03T20:00:00Z', 'Asia/Karachi'), '2027-01-04');
});

test('WhatsApp links use the country code, or no number at all', () => {
  assert.match(
    whatsapp('Hi', '0300 1234567'),
    /^https:\/\/wa\.me\/923001234567\?text=Hi$/
  );
  assert.match(whatsapp('Hi', '+44 7700 900123'), /wa\.me\/447700900123\?/);
  assert.match(whatsapp('Hi & bye'), /wa\.me\/\?text=Hi%20%26%20bye$/);
});

test('calendar links carry the right start and end', () => {
  const url = new URL(
    googleCalendar({
      title: 'Maths',
      start: '2027-01-04T04:00:00.000Z',
      minutes: 90,
      details: '',
    })
  );
  assert.equal(
    url.searchParams.get('dates'),
    '20270104T040000Z/20270104T053000Z'
  );
});

test('a date and time in a time zone become the right moment', () => {
  assert.equal(
    moment('2027-01-05', '17:30', 'Asia/Karachi'),
    '2027-01-05T12:30:00.000Z'
  );
  assert.equal(
    moment('2027-07-05', '17:30', 'Europe/London'),
    '2027-07-05T16:30:00.000Z'
  );
  // The clocks in London jump from 1:00 to 2:00 that night.
  assert.equal(moment('2027-03-28', '01:30', 'Europe/London'), null);
});

test('a number next to Urdu letters stays in one piece', () => {
  assert.equal(wholeNumbers('ایزی پیسہ 0300 1234567'), 'ایزی پیسہ 03001234567');
  assert.equal(wholeNumbers('JazzCash 0300 1234567'), 'JazzCash 0300 1234567');
});
