import type { Source } from "@/lib/types";

/** Credit lines that some job APIs ask for next to their listings. */
export function SourceCredit({ source }: { source: Source }) {
  if (source === "adzuna")
    return (
      <a
        href="https://www.adzuna.co.in"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-[23px] min-w-[116px] items-center justify-center rounded border border-line bg-card px-2 text-xs font-semibold text-ink"
      >
        Jobs by Adzuna
      </a>
    );
  if (source === "jooble")
    return (
      <a href="https://jooble.org" target="_blank" rel="noopener noreferrer" className="text-xs text-muted underline">
        Jobs by Jooble
      </a>
    );
  if (source === "arbeitnow")
    return (
      <a href="https://www.arbeitnow.com" target="_blank" rel="noopener noreferrer" className="text-xs text-muted underline">
        Jobs by Arbeitnow
      </a>
    );
  return null;
}
