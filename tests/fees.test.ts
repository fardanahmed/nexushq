import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { MonthlyStudent } from '../src/lib/api.ts';
import {
  addMonths,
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
    '2027-01',
    '2026-12',
    '2026-11',
  ]);
  assert.equal(
    tickable(student({ since: '2020-01' }), '2026-12-24').length,
    13
  );
});

test('the reminder says what is owed and how to pay', () => {
  assert.equal(
    reminder({
      name: 'Bilal',
      months: ['November', 'December'],
      amount: 'PKR 24,000',
      pay: 'JazzCash 0300 0000000',
    }),
    'Hi Bilal, the fees for November and December are PKR 24,000.\n\nYou can pay here:\nJazzCash 0300 0000000'
  );
  assert.equal(
    reminder({
      name: 'Bilal',
      months: ['December'],
      amount: 'PKR 12,000',
      pay: '',
    }),
    'Hi Bilal, the fee for December is PKR 12,000.'
  );
});
