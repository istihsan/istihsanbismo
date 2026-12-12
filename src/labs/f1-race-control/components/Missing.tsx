/** The shared unavailable marker: a dash on screen, words for screen readers. Never a zero. */
export function Missing({ label }: { label: string }) {
  return (
    <>
      <span className="f1rc-missing" aria-hidden="true">
        —
      </span>
      <span className="f1rc-sr">{label}</span>
    </>
  );
}
