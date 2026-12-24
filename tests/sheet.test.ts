import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changes, inKarachi, moves } from '../src/lib/abroad.ts';
import { sheet } from '../src/lib/sheet.ts';

test('the sheet keeps commas, quotes and Urdu, and runs nothing', () => {
  const text = sheet({
    timeZone: 'Asia/Karachi',
    monthly: [
      {
        _id: '1',
        name: 'بلال',
        phone: '',
        fee: 40,
        currency: 'GBP',
        dueDay: 5,
        since: '2020-01',
        ended: true,
        paid: [{ month: '2026-12', amount: 40 }],
      },
    ],
    bookings: [
      {
        _id: '2',
        token: '',
        title: 'Maths, O Level;=1+1',
        minutes: 60,
        price: 3000,
        currency: 'PKR',
        start: '2026-12-25T12:00:00.000Z',
        status: 'confirmed',
        holdUntil: null,
        reference: 'EP "77"',
        note: '',
        createdAt: '',
        client: { name: '=HYPERLINK("x")', email: '', phone: '+92 300 1' },
      },
    ],
  });
  assert.deepEqual(text.trim().split('\r\n').slice(1), [
    `2026-12-25,17:00,"'=HYPERLINK(""x"")",'+92 300 1,,"Maths, O Level;'=1+1",3000,PKR,Confirmed,"EP ""77""",`,
    '2026-12,,بلال,,,Monthly fee,40,GBP,Paid,,',
  ]);
});

test('lesson times abroad, before and after the clocks change', () => {
  assert.equal(inKarachi('2027-01-15', '17:00', 'Europe/London'), '10:00 pm');
  assert.equal(inKarachi('2027-07-15', '17:00', 'Europe/London'), '9:00 pm');
  assert.equal(
    inKarachi('2027-01-15', '17:00', 'America/New_York'),
    '3:00 am, next day'
  );
  assert.deepEqual(
    changes('Europe/London', 2027).map((d) => d.slice(0, 10)),
    ['2027-03-28', '2027-10-31']
  );
  assert.deepEqual(
    changes('America/New_York', 2027).map((d) => d.slice(0, 10)),
    ['2027-03-14', '2027-11-07']
  );
  assert.equal(moves('Asia/Dubai'), false);
});
