import Link from "next/link";
import { refreshAction, scoreBatchAction } from "@/app/actions";
import { ActionButton } from "@/components/ActionButton";
import { JobRows } from "@/components/JobRows";
import { ago } from "@/lib/format";
import { llmReady } from "@/lib/llm";
import { getJobs, getProfile, storageReady } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function Today() {
  if (!storageReady()) return <Setup items={["Connect a Vercel Blob store to this project."]} />;
  const [jobs, profile] = await Promise.all([getJobs(), getProfile()]);
  const list = Object.values(jobs);
  const week = Date.now() - 7 * 86400000;
  const count = {
    fresh: list.filter((j) => j.status === "new").length,
    strong: list.filter((j) => (j.match?.score ?? 0) >= 70 && ["new", "saved"].includes(j.status)).length,
    approved: list.filter((j) => j.status === "approved").length,
    appliedWeek: list.filter((j) => j.appliedAt && new Date(j.appliedAt).getTime() > week).length,
    interviews: list.filter((j) => j.status === "interview").length,
    unscored: list.filter((j) => !j.match && !["archived", "rejected"].includes(j.status)).length,
  };
  const top = list
    .filter((j) => ["new", "saved"].includes(j.status) && j.match)
    .sort((a, b) => (b.match!.score - a.match!.score) || (b.postedAt ?? "").localeCompare(a.postedAt ?? ""))
    .slice(0, 8);
  const waiting = list.filter((j) => j.status === "approved");

  const setup: string[] = [];
  if (!profile.resumeText.trim()) setup.push("Add your resume on the Profile page.");
  if (!llmReady()) setup.push("Add GROQ_API_KEY in Vercel (Settings > Environment Variables), then redeploy.");

  return (
    <div className="space-y-10">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-semibold">Today</h1>
          <p className="mt-1 text-sm text-muted">
            {profile.lastRefresh
              ? `Jobs last refreshed ${ago(profile.lastRefresh.at)} from ${profile.companies.length} company boards. New jobs come in every morning.`
              : "No jobs yet. Refresh to pull roles from your company boards."}
          </p>
        </div>
        <div className="flex flex-wrap items-start gap-2">
          <ActionButton action={refreshAction} pendingText="Searching boards...">
            Refresh jobs
          </ActionButton>
          <ActionButton action={scoreBatchAction} primary pendingText="Scoring...">
            Score {count.unscored ? Math.min(8, count.unscored) : ""} new jobs
          </ActionButton>
        </div>
      </section>

      {setup.length > 0 && <Setup items={setup} inline />}

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Stat n={count.fresh} label="New to review" href="/jobs?status=new" />
        <Stat n={count.strong} label="Strong matches" href="/jobs?min=70" />
        <Stat n={count.approved} label="Approved, not sent" href="/jobs?status=approved" />
        <Stat n={count.appliedWeek} label="Applied this week" href="/board" />
        <Stat n={count.interviews} label="Interviews" href="/board" />
      </section>

      {waiting.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Approved, waiting for you to submit</h2>
          <JobRows jobs={waiting} />
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-xl font-semibold">Best matches</h2>
          <Link href="/jobs" className="text-sm text-accent hover:underline">
            All jobs
          </Link>
        </div>
        {top.length ? (
          <JobRows jobs={top} />
        ) : (
          <p className="card p-6 text-sm text-muted">Scored jobs show up here. Refresh, then press Score.</p>
        )}
      </section>
    </div>
  );
}

function Stat({ n, label, href }: { n: number; label: string; href: string }) {
  return (
    <Link href={href} className="card block p-4 transition hover:border-ink">
      <div className="font-display text-3xl font-semibold tabular-nums">{n}</div>
      <div className="mt-1 text-xs text-muted">{label}</div>
    </Link>
  );
}

function Setup({ items, inline }: { items: string[]; inline?: boolean }) {
  return (
    <div className={`${inline ? "" : "mt-10"} rounded-xl border border-warn/30 bg-warn-soft p-5`}>
      <p className="font-semibold text-warn">To finish setting up</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </div>
  );
}

