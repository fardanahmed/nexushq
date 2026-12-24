import { useMemo, useState } from 'react';
import type { MonthlyStudent } from '../lib/api';
import {
  currencies,
  dateKey,
  fullDay,
  money,
  shortDay,
  whatsapp,
  wholeNumbers,
} from '../lib/format';
import {
  addMonths,
  family,
  isPaid,
  list,
  monthName,
  monthOf,
  owing,
  reminder,
  tickable,
} from '../lib/fees';
import type { Actions, Data } from './App';
import { lessonsIn } from '../lib/series';
import { receiptText } from '../lib/receipt';
import { Sheet } from './LessonDialogs';
import Person from './Person';
import ReceiptPicture from './ReceiptPicture';

const ordinal = (n: number) =>
  `${n}${n > 3 && n < 21 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;

// Yellow while a fee is open, the same as a lesson that waits for its payment.
function status(s: MonthlyStudent, today: string): [string, string] {
  const owed = owing(s, today);
  if (owed.length)
    return [
      owed.length > 1 ? `${owed.length} months late` : 'Not paid',
      'held',
    ];
  const now = monthOf(today);
  if (isPaid(s, now)) return ['Paid', 'confirmed'];
  const next = s.since > now ? s.since : now;
  const due = `${next}-${String(s.dueDay).padStart(2, '0')}T12:00:00Z`;
  return [`Due ${shortDay(due, 'UTC')}`, ''];
}

// One student who owes something: mark the oldest month as paid, or send a reminder.
function Owes({
  s,
  profile,
  monthly,
  change,
}: { s: MonthlyStudent } & Pick<Data, 'profile' | 'monthly'> &
  Pick<Actions, 'change'>) {
  const [busy, setBusy] = useState(false);
  const today = dateKey(new Date(), profile.timeZone);
  const months = owing(s, today);
  const names = months.map((m) => monthName(m, today));
  if (!months.length) return null;
  const together = family(s, monthly, today);
  return (
    <div className="actions">
      <button
        className="btn paid"
        type="button"
        disabled={busy}
        aria-busy={busy}
        onClick={async () => {
          setBusy(true);
          await change(
            `/coach/monthly/${s._id}`,
            'PATCH',
            { month: months[0], paid: true },
            `${s.name} has paid for ${names[0]}.`,
            {
              amount: money(s.fee, s.currency),
              receipt: whatsapp(
                receiptText({
                  from: profile.name,
                  student: s.name,
                  what: monthName(months[0], ''),
                  amount: money(s.fee, s.currency),
                  date: fullDay(today),
                }),
                s.phone
              ),
              undo: { month: months[0], paid: false },
            }
          );
          setBusy(false);
        }}
      >
        <span>
          {months.length > 1 ? `${names[0]} received` : 'Payment received'}
          <span className="sr-only"> from {s.name}</span>
        </span>
      </button>
      {together[0]._id === s._id ? (
        <a
          className="btn line"
          href={whatsapp(
            reminder(together, today, wholeNumbers(profile.payInstructions)),
            s.phone
          )}
        >
          <span>
            Remind
            <span className="sr-only">
              {' '}
              {list(together.map((o) => o.name))}
            </span>
            <span className="roomy"> on WhatsApp</span>
          </span>
        </a>
      ) : (
        <small>In the reminder for {together[0].name}</small>
      )}
    </div>
  );
}

// On the home screen: only the people who owe a fee.
export function FeesDue({
  profile,
  monthly,
  change,
}: Pick<Data, 'profile' | 'monthly'> & Pick<Actions, 'change'>) {
  const today = dateKey(new Date(), profile.timeZone);
  // Children of one parent stand together.
  const late = [
    ...new Set(
      monthly
        .filter((s) => owing(s, today).length)
        .flatMap((s) => family(s, monthly, today))
    ),
  ];
  if (!late.length) return null;
  return (
    <section className="card" aria-labelledby="fees-due">
      <h2 id="fees-due">Monthly fees to collect</h2>
      <ul className="rows">
        {late.slice(0, 5).map((s) => (
          <li key={s._id} className="fee">
            <p>
              <b className="big">{s.name}</b>
              <br />
              {money(s.fee * owing(s, today).length, s.currency)} for{' '}
              {list(owing(s, today).map((m) => monthName(m, today)))}
            </p>
            <Owes s={s} profile={profile} monthly={monthly} change={change} />
          </li>
        ))}
      </ul>
      {late.length > 5 && (
        <p>
          <a href="#students">See all {late.length} students who owe a fee</a>
        </p>
      )}
    </section>
  );
}

export function Monthly({
  profile,
  monthly,
  bookings,
  change,
}: Pick<Data, 'profile' | 'monthly' | 'bookings'> & Pick<Actions, 'change'>) {
  const [open, setOpen] = useState('');
  const [receipt, setReceipt] = useState('');
  const today = dateKey(new Date(), profile.timeZone);
  const active = monthly.filter((s) => !s.ended);
  const chosen = active.find((s) => s._id === open);
  const payer = active.find((s) => s._id === receipt);
  const lessons =
    chosen &&
    lessonsIn(
      bookings,
      chosen.name,
      monthOf(today),
      new Date(),
      profile.timeZone
    );
  return (
    <section className="card" aria-labelledby="monthly">
      <div className="between">
        <h2 id="monthly">Monthly fees</h2>
        <button
          className="btn line"
          type="button"
          onClick={() => setOpen('new')}
        >
          Add a monthly student
        </button>
      </div>
      {active.length ? (
        <ul className="rows">
          {active.map((s) => {
            const [text, tone] = status(s, today);
            return (
              <li key={s._id}>
                <button
                  className="person"
                  type="button"
                  onClick={() => setOpen(s._id)}
                >
                  <Person
                    name={s.name}
                    // Once it is late, the word beside it says more than the day.
                    line={`${money(s.fee, s.currency)} a month${tone === 'held' ? '' : `, due on the ${ordinal(s.dueDay)}`}`}
                    word={text}
                    tone={tone}
                  />
                </button>
                <Owes
                  s={s}
                  profile={profile}
                  monthly={monthly}
                  change={change}
                />
              </li>
            );
          })}
        </ul>
      ) : (
        <p>
          Do some students pay you by the month? Add them here to see who has
          paid and remind the ones who have not.
        </p>
      )}
      {(open === 'new' || chosen) && (
        <Student
          key={open}
          s={chosen}
          lessons={lessons}
          today={today}
          currency={chosen?.currency ?? profile.currency}
          change={change}
          close={() => setOpen('')}
          receipt={() => {
            setOpen('');
            setReceipt(open);
          }}
        />
      )}
      {payer && (
        <MonthReceipt
          s={payer}
          today={today}
          from={profile.name}
          close={() => setReceipt('')}
        />
      )}
    </section>
  );
}

function MonthReceipt({
  s,
  today,
  from,
  close,
}: {
  s: MonthlyStudent;
  today: string;
  from: string;
  close: () => void;
}) {
  const paid = [...s.paid].sort((a, b) => (a.month < b.month ? 1 : -1));
  const [month, setMonth] = useState(paid[0].month);
  const amount = paid.find((p) => p.month === month)!.amount;
  const r = useMemo(
    () => ({
      from,
      student: s.name,
      // The year is always there: a receipt is kept.
      what: monthName(month, ''),
      amount: money(amount, s.currency),
      date: fullDay(today),
    }),
    [from, s, month, amount, today]
  );
  return (
    <Sheet title="Fee receipt" close={close}>
      {paid.length > 1 && (
        <label>
          Month
          <select value={month} onChange={(e) => setMonth(e.target.value)}>
            {paid.map((p) => (
              <option key={p.month} value={p.month}>
                {monthName(p.month, '')}
              </option>
            ))}
          </select>
        </label>
      )}
      <ReceiptPicture r={r} phone={s.phone} />
    </Sheet>
  );
}

function Student({
  s,
  lessons,
  today,
  currency,
  change,
  close,
  receipt,
}: {
  s?: MonthlyStudent;
  lessons?: ReturnType<typeof lessonsIn>;
  today: string;
  currency: string;
  change: Actions['change'];
  close: () => void;
  receipt: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [stopping, setStopping] = useState(false);
  // The tick moves at once and goes back if saving fails.
  const [ticked, setTicked] = useState({ month: '', on: false });
  const now = monthOf(today);

  async function send(body: unknown, done: string, shut = true) {
    setBusy(true);
    setError('');
    const failed = await change(
      s ? `/coach/monthly/${s._id}` : '/coach/monthly',
      s ? 'PATCH' : 'POST',
      body,
      done
    );
    setBusy(false);
    if (failed) setError(failed);
    else if (shut) close();
  }

  return (
    <Sheet title={s ? s.name : 'Add a monthly student'} close={close}>
      {s && (
        <>
          {lessons && lessons.done + lessons.missed + lessons.ahead > 0 && (
            <p>
              Lessons in {monthName(now, today)}: {lessons.done} done
              {lessons.missed > 0 && `, ${lessons.missed} missed`}
              {lessons.ahead > 0 && `, ${lessons.ahead} to come`}
            </p>
          )}
          <fieldset>
            <legend>Months paid</legend>
            <small>A tick is saved straight away.</small>
            {tickable(s, today).map((m) => (
              <label className="tick" key={m}>
                <input
                  type="checkbox"
                  checked={ticked.month === m ? ticked.on : isPaid(s, m)}
                  disabled={busy}
                  onChange={async (e) => {
                    const on = e.target.checked;
                    setTicked({ month: m, on });
                    await send(
                      { month: m, paid: on },
                      on
                        ? `${s.name} has paid for ${monthName(m, today)}`
                        : `${monthName(m, today)} is not paid`,
                      false
                    );
                    setTicked({ month: '', on });
                  }}
                />
                {monthName(m, today)}
              </label>
            ))}
          </fieldset>
          {s.paid.length > 0 && (
            <button className="btn line" type="button" onClick={receipt}>
              Make a receipt
            </button>
          )}
        </>
      )}
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<
            string,
            string
          >;
          void send(
            {
              name: f.name,
              phone: f.phone,
              fee: Number(f.fee),
              dueDay: Number(f.dueDay),
              ...(!s && { since: f.since, currency: f.currency }),
            },
            s ? 'Saved' : `${f.name.trim()} is on your list`
          );
        }}
      >
        <label>
          Student
          <input
            name="name"
            required
            maxLength={80}
            autoComplete="off"
            defaultValue={s?.name}
          />
        </label>
        <label>
          WhatsApp number (optional)
          <small>
            The student's or a parent's. Reminders open a chat with it.
          </small>
          <input
            name="phone"
            type="tel"
            maxLength={30}
            defaultValue={s?.phone}
          />
        </label>
        <div className="pair">
          <label>
            {s ? `Fee in ${currency}` : 'Fee a month'}
            <input
              name="fee"
              type="number"
              inputMode="numeric"
              required
              min={1}
              max={10000000}
              step={1}
              defaultValue={s?.fee}
            />
          </label>
          {!s && (
            <label>
              Currency
              <select name="currency" defaultValue={currency}>
                {[...new Set([currency, ...currencies])].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          )}
          <label>
            Due on the
            <select name="dueDay" defaultValue={s?.dueDay ?? 5}>
              {Array.from({ length: 28 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {ordinal(n)}
                </option>
              ))}
            </select>
          </label>
          {!s && (
            <label>
              First month
              <select name="since" defaultValue={now}>
                {[-2, -1, 0, 1, 2].map((n) => (
                  <option key={n} value={addMonths(now, n)}>
                    {monthName(addMonths(now, n), today)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="btn wide" disabled={busy} aria-busy={busy}>
          {s ? 'Save' : 'Add the student'}
        </button>
      </form>
      {s && (
        <>
          {stopping ? (
            <div className="stack tight">
              <p>
                Stop the monthly fee? {s.name} leaves this list, also with
                months that are not paid. What you were paid stays in your
                totals.
              </p>
              <div className="actions">
                <button
                  className="btn danger"
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void send({ ended: true }, `${s.name} is off the list`)
                  }
                >
                  Stop the fee
                </button>
                <button
                  className="link"
                  type="button"
                  onClick={() => setStopping(false)}
                >
                  Keep it
                </button>
              </div>
            </div>
          ) : (
            <button
              className="link stop"
              type="button"
              style={{ justifySelf: 'start' }}
              onClick={() => setStopping(true)}
            >
              Stop the monthly fee
            </button>
          )}
        </>
      )}
    </Sheet>
  );
}
