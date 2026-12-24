import { clock24, dateKey, moment, time } from './format.ts';

// Where students of teachers in Pakistan often live. In the first two the clocks never change.
export const places = [
  ['Riyadh', 'Asia/Riyadh'],
  ['Dubai', 'Asia/Dubai'],
  ['London, UK', 'Europe/London'],
  ['Berlin, Paris, Oslo', 'Europe/Berlin'],
  ['New York, Toronto', 'America/New_York'],
  ['Chicago, Houston', 'America/Chicago'],
  ['Los Angeles, Seattle', 'America/Los_Angeles'],
  ['Sydney, Melbourne', 'Australia/Sydney'],
] as const;

// What a clock in Karachi shows when it is this date and time at the student's place.
export const inKarachi = (date: string, clock: string, zone: string) => {
  const at = moment(date, clock, zone)!;
  const there = dateKey(at, 'Asia/Karachi');
  return (
    time(at, 'Asia/Karachi') +
    (there > date ? ', next day' : there < date ? ', day before' : '')
  );
};

// The days in a year when the clocks change, at noon UTC.
export const changes = (zone: string, year: number) => {
  const noon = (day: number) => Date.UTC(year, 0, day, 12);
  return Array.from({ length: 364 }, (_, i) => i + 2)
    .filter((d) => clock24(noon(d), zone) !== clock24(noon(d - 1), zone))
    .map((d) => new Date(noon(d)).toISOString());
};

// Whether the clocks change there at all.
export const moves = (zone: string) => changes(zone, 2027).length > 0;
