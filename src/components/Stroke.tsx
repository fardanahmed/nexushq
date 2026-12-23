// A block coloured in by hand: grey pencil while a time is only held, solid ink once it is paid.
const zigzag = Array.from(
  { length: 23 },
  (_, i) =>
    `${i ? 'L' : 'M'}${(i * 4.6 + (i % 2 ? 3 : -1)).toFixed(1)},${i % 2 ? 3 : 97}`
).join('');

export default function Stroke({ ink }: { ink: boolean }) {
  return (
    <svg
      className="stroke"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path className="pencil" d={zigzag} pathLength={1} />
      {ink && <path className="ink" d={zigzag} pathLength={1} />}
    </svg>
  );
}
