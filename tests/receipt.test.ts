import { test } from 'node:test';
import assert from 'node:assert/strict';
import { receiptText, wrap } from '../src/lib/receipt.ts';

const wide = (s: string) => [...s].length;

test('long names go onto more lines and no letter is lost', () => {
  assert.deepEqual(wrap('  Bilal   Ahmed ', 20, wide), ['Bilal Ahmed']);
  assert.deepEqual(wrap('Bilal Ahmed Khan', 11, wide), ['Bilal Ahmed', 'Khan']);
  assert.deepEqual(wrap('Al Abdulrahmanabdul', 8, wide), [
    'Al',
    'Abdulrah',
    'manabdul',
  ]);
  assert.deepEqual(wrap('abc', 0, wide), ['a', 'b', 'c']);
  assert.deepEqual(wrap('   ', 10, wide), []);
});

test('the text leaves out what was not filled in', () => {
  assert.equal(
    receiptText({
      from: 'Ayesha',
      student: 'Bilal',
      what: 'January 2027',
      // Intl puts a space that does not break after the currency.
      amount: 'PKR\u00a012,000',
      date: '5 January 2027',
    }),
    'Received PKR 12,000 from Bilal for January 2027. 5 January 2027. Thank you, Ayesha.'
  );
});
