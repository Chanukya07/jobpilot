import Link from "next/link";
import { ScoreBadge } from "@/components/ScoreBadge";
import { StatusSelect } from "@/components/StatusSelect";
import { ago, jobHref } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { getJobs } from "@/lib/store";
import { BOARD_COLUMNS, SOURCE_LABEL, STATUS_LABEL } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Board() {
  const user = await requireUser();
  const jobs = Object.values(await getJobs(user.id));
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-semibold">Tracker</h1>
        <p className="mt-1 text-sm text-muted">Change a card&apos;s status to move it. New jobs stay on the Jobs page until their resume is tailored.</p>
      </div>
      <div className="flex gap-4 overflow-x-auto pb-4">
        {BOARD_COLUMNS.map((col) => {
          const cards = jobs
            .filter((j) => j.status === col)
            .sort((a, b) => (b.appliedAt ?? b.updatedAt).localeCompare(a.appliedAt ?? a.updatedAt));
          return (
            <section key={col} className="w-72 shrink-0 space-y-3">
              <h2 className="flex items-baseline justify-between font-sans text-sm font-semibold">
                {STATUS_LABEL[col]} <span className="text-muted tabular-nums">{cards.length}</span>
              </h2>
              {cards.map((j) => (
                <div key={j.id} className="card space-y-2 p-3">
                  <div className="flex items-start gap-2">
                    <ScoreBadge score={j.match?.score} />
                    <Link href={jobHref(j.id)} className="min-w-0 flex-1 hover:underline">
                      <div className="text-sm font-medium leading-snug">{j.title}</div>
                      <div className="text-xs text-muted">{j.company}</div>
                    </Link>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs text-muted">
                    <span>
                      {SOURCE_LABEL[j.source]}
                      {j.appliedAt ? ` · applied ${ago(j.appliedAt)}` : ""}
                    </span>
                    <StatusSelect id={j.id} status={j.status} />
                  </div>
                </div>
              ))}
              {!cards.length && <p className="rounded-xl border border-dashed border-line p-4 text-xs text-muted">Nothing here.</p>}
            </section>
          );
        })}
      </div>
    </div>
  );
}
