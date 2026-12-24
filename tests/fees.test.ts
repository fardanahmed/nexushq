import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { MonthlyStudent } from '../src/lib/api.ts';
import {
  addMonths,
  family,
  monthName,
  owing,
  reminder,
  tickable,
} from '../src/lib/fees.ts';

const student = (o: Partial<MonthlyStudent> = {}): MonthlyStudent => ({
  _id: '1',
  name: 'Bilal',
  phone: '',
  fee: 12000,
  currency: 'PKR',
  dueDay: 5,
  since: '2026-11',
  ended: false,
  paid: [],
  ...o,
});

test('a month is owed from its due day, and stays owed until it is paid', () => {
  const s = student();
  assert.deepEqual(owing(s, '2026-11-04'), []);
  assert.deepEqual(owing(s, '2026-11-05'), ['2026-11']);
  assert.deepEqual(owing(s, '2026-12-04'), ['2026-11']);
  assert.deepEqual(owing(s, '2027-01-05'), ['2026-11', '2026-12', '2027-01']);
  const paid = [{ month: '2026-12', amount: 12000 }];
  assert.deepEqual(owing(student({ paid }), '2027-01-01'), ['2026-11']);
});

test('nothing is owed before the first month or after the student stops', () => {
  assert.deepEqual(owing(student({ since: '2027-01' }), '2026-12-28'), []);
  assert.deepEqual(owing(student({ ended: true }), '2027-03-28'), []);
});

test('months cross the year and carry the year when it is another one', () => {
  assert.equal(addMonths('2026-12', 1), '2027-01');
  assert.equal(addMonths('2026-01', -1), '2025-12');
  assert.equal(monthName('2026-12', '2026-12-24'), 'December');
  assert.equal(monthName('2026-12', '2027-01-02'), 'December 2026');
});

test('the months to tick run from the start, or a year back, to next month', () => {
  assert.deepEqual(tickable(student(), '2026-12-24'), [
    '2026-12',
    '2027-01',
    '2026-11',
  ]);
  assert.equal(
    tickable(student({ since: '2020-01' }), '2026-12-24').length,
    13
  );
});

test('the reminder says what is owed and how to pay', () => {
  assert.equal(
    reminder([student()], '2026-12-24', 'JazzCash 0300 0000000'),
    'Hi Bilal, the fees for November and December are PKR 24,000.\n\nYou can pay here:\nJazzCash 0300 0000000'
  );
  assert.equal(
    reminder([student({ since: '2026-12' })], '2026-12-24', ''),
    'Hi Bilal, the fee for December is PKR 12,000.'
  );
});

test('a parent gets one reminder for all children', () => {
  const bilal = student({ phone: '0300 1234567' });
  const sana = student({
    _id: '2',
    name: 'Sana',
    phone: '+92 300 1234567',
    since: '2026-12',
    fee: 10000,
  });
  const others = [
    student({ _id: '3', name: 'Other number', phone: '0301 1234567' }),
    student({
      _id: '4',
      name: 'Paid in pounds',
      phone: '03001234567',
      currency: 'GBP',
    }),
    student({
      _id: '5',
      name: 'Not due',
      phone: '03001234567',
      since: '2027-01',
    }),
    student({ _id: '6', name: 'No number' }),
  ];
  const all = [others[0], bilal, others[1], sana, others[2], others[3]];
  const today = '2026-12-24';
  assert.deepEqual(family(sana, all, today), [bilal, sana]);
  // Students without a number have nothing in common.
  const none = student({ _id: '7', name: 'No number too' });
  assert.deepEqual(family(none, [...all, none], today), [none]);
  assert.equal(
    reminder([bilal, sana], today, 'JazzCash 0300 0000000'),
    'Hi, the fees for Bilal and Sana are PKR 34,000 together.\n\nBilal, November and December: PKR 24,000\nSana, December: PKR 10,000\n\nYou can pay here:\nJazzCash 0300 0000000'
  );
});
