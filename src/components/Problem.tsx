// What went wrong, read out as soon as it appears.
export default function Problem({ text }: { text: React.ReactNode }) {
  if (!text) return null;
  return (
    <p className="error" role="alert">
      {text}
    </p>
  );
}
