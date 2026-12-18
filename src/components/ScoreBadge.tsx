export function ScoreBadge({ score, size = "sm" }: { score?: number; size?: "sm" | "lg" }) {
  const base = size === "lg" ? "h-16 w-16 text-2xl" : "h-9 w-9 text-sm";
  if (score === undefined)
    return (
      <span
        title="Not scored yet"
        className={`${base} inline-flex shrink-0 items-center justify-center rounded-full border border-dashed border-line text-muted`}
      >
        –
      </span>
    );
  const tone =
    score >= 75 ? "bg-accent text-white" : score >= 55 ? "bg-accent-soft text-accent" : score >= 35 ? "bg-warn-soft text-warn" : "bg-bad-soft text-bad";
  return (
    <span
      title={`Match score ${score} of 100`}
      className={`${base} ${tone} inline-flex shrink-0 items-center justify-center rounded-full font-semibold tabular-nums`}
    >
      {score}
    </span>
  );
}
