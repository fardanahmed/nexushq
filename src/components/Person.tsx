// The same row for every student: letter, name, one line, and a word on the right when something is open.
export default function Person({
  name,
  line,
  word,
  tone,
}: {
  name: string;
  line: React.ReactNode;
  word?: string;
  tone?: string;
}) {
  return (
    <>
      <span className="face" aria-hidden="true">
        {name.trim()[0].toUpperCase()}
      </span>
      <span>
        <b className="big">{name}</b>
        <br />
        {line}
      </span>
      {word && <span className={`pill ${tone}`}>{word}</span>}
    </>
  );
}
