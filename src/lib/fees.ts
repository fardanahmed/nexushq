import type { MonthlyStudent } from './api';
import { chatNumber, money } from './format.ts';

// Months are written like 2027-01, so they sort and compare as text.
export const monthOf = (dateKey: string) => dateKey.slice(0, 7);

export const addMonths = (month: string, n: number) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n)).toISOString().slice(0, 7);
};

const between = (from: string, to: string) => {
  const months: string[] = [];
  for (let m = from; m <= to; m = addMonths(m, 1)) months.push(m);
  return months;
};

// "December", or "December 2025" when it is not this year.
export const monthName = (month: string, today: string) =>
  new Intl.DateTimeFormat('en-GB', {
    month: 'long',
    timeZone: 'UTC',
    ...(month.slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }),
  }).format(Date.parse(`${month}-15T12:00:00Z`));

export const isPaid = (s: MonthlyStudent, month: string) =>
  s.paid.some((p) => p.month === month);

// Unpaid months, oldest first. This month counts from its due day.
export const owing = (s: MonthlyStudent, today: string) =>
  s.ended
    ? []
    : between(s.since, monthOf(today)).filter(
        (m) =>
          !isPaid(s, m) &&
          (m < monthOf(today) || Number(today.slice(8)) >= s.dueDay)
      );

// The months a tutor can tick: this month, the next one, then a year back.
export const tickable = (s: MonthlyStudent, today: string) => {
  const now = monthOf(today);
  const first = addMonths(now, -11);
  const last = addMonths(now, 1);
  const months = between(
    s.since > first ? s.since : first,
    s.since > last ? s.since : last
  ).reverse();
  return [
    ...months.filter((m) => m === now),
    ...months.filter((m) => m !== now),
  ];
};

export const list = (words: string[]) =>
  new Intl.ListFormat('en-GB').format(words);

// Everyone who owes a fee behind the same WhatsApp number: a parent gets one message for all their children.
export const family = (
  s: MonthlyStudent,
  all: MonthlyStudent[],
  today: string
) => {
  const number = chatNumber(s.phone);
  return all.filter(
    (o) =>
      o._id === s._id ||
      (number &&
        chatNumber(o.phone) === number &&
        o.currency === s.currency &&
        owing(o, today).length > 0)
  );
};

export const reminder = (
  students: MonthlyStudent[],
  today: string,
  pay: string
) => {
  const amount = (list: MonthlyStudent[]) =>
    money(
      list.reduce((sum, s) => sum + s.fee * owing(s, today).length, 0),
      list[0].currency
    ).replace(/\u00a0/g, ' ');
  const months = (s: MonthlyStudent) =>
    owing(s, today).map((m) => monthName(m, today));
  const [one, ...others] = students;
  const many = months(one).length > 1;
  const text = others.length
    ? `Hi, the fees for ${list(students.map((s) => s.name))} are ${amount(students)} together.\n${students.map((s) => `\n${s.name}, ${list(months(s))}: ${amount([s])}`).join('')}`
    : `Hi ${one.name}, the ${many ? 'fees' : 'fee'} for ${list(months(one))} ${many ? 'are' : 'is'} ${amount(students)}.`;
  return text + (pay && `\n\nYou can pay here:\n${pay}`);
};
