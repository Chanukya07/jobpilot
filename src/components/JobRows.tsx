import Link from "next/link";
import { ScoreBadge } from "@/components/ScoreBadge";
import { ago, jobHref } from "@/lib/format";
import { SOURCE_LABEL, STATUS_LABEL, type Job } from "@/lib/types";

export function JobRows({ jobs }: { jobs: Job[] }) {
  return (
    <ul className="card divide-y divide-line overflow-hidden">
      {jobs.map((j) => (
        <li key={j.id}>
          <Link href={jobHref(j.id)} className="flex items-center gap-4 px-4 py-3 hover:bg-paper">
            <ScoreBadge score={j.match?.score} />
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">{j.title}</div>
              <div className="truncate text-sm text-muted">
                {j.company}
                {j.location ? ` · ${j.location}` : ""}
              </div>
            </div>
            <div className="hidden shrink-0 text-right text-xs text-muted sm:block">
              <div>{SOURCE_LABEL[j.source]}</div>
              <div>{j.postedAt ? ago(j.postedAt) : ""}</div>
            </div>
            <span className="hidden shrink-0 rounded-full border border-line px-2 py-0.5 text-xs text-muted md:inline">
              {STATUS_LABEL[j.status]}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
