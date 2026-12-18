import Link from "next/link";
import { aiMoreAction, runNowAction } from "@/app/actions";
import { ActionButton } from "@/components/ActionButton";
import { AutoSearch } from "@/components/AutoSearch";
import { JobRows } from "@/components/JobRows";
import { ago } from "@/lib/format";
import { isDue } from "@/lib/jobs";
import { llmReady } from "@/lib/llm";
import { requireUser } from "@/lib/session";
import { getJobs, getProfile, storageReady } from "@/lib/store";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export default async function Today() {
  if (!storageReady()) return <Setup items={["The site owner needs to connect a Vercel Blob store."]} />;
  const user = await requireUser();
  const [jobs, profile] = await Promise.all([getJobs(user.id), getProfile(user.id)]);
  const list = Object.values(jobs);
  const week = Date.now() - 7 * 86400000;
  const open = (s: string) => !["archived", "rejected"].includes(s);
  const count = {
    ready: list.filter((j) => j.status === "ready").length,
    fresh: list.filter((j) => j.status === "new").length,
    approved: list.filter((j) => j.status === "approved").length,
    appliedWeek: list.filter((j) => j.appliedAt && new Date(j.appliedAt).getTime() > week).length,
    interviews: list.filter((j) => j.status === "interview").length,
    unscored: list.filter((j) => !j.match && open(j.status)).length,
  };
  const ready = list
    .filter((j) => j.status === "ready")
    .sort((a, b) => (b.match?.score ?? 0) - (a.match?.score ?? 0))
    .slice(0, 10);
  const waiting = list.filter((j) => j.status === "approved");
  const top = list
    .filter((j) => j.status === "new" && j.match)
    .sort((a, b) => b.match!.score - a.match!.score || (b.postedAt ?? "").localeCompare(a.postedAt ?? ""))
    .slice(0, 8);

  const hasResume = Boolean(profile.resumeText.trim());
  const setup: string[] = [];
  if (!hasResume) setup.push("Upload your resume on the Profile page. JobPilot starts searching right after.");
  if (!llmReady()) setup.push("AI scoring is off until the site owner adds a Groq key.");
  const due = hasResume && isDue(profile);
  const run = profile.lastRun;

  return (
    <div className="space-y-10">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-semibold">Today</h1>
          <p className="mt-1 text-sm text-muted">
            {run
              ? `Last search ${ago(run.at)}: ${run.found} jobs fit, ${run.added} new. JobPilot searches again every day and when you visit.`
              : "JobPilot searches for you automatically once your resume is in."}
          </p>
        </div>
        {hasResume && (
          <div className="flex flex-wrap items-start gap-2">
            <ActionButton action={runNowAction} pendingText="Searching...">
              Search now
            </ActionButton>
            {count.unscored > 0 && llmReady() && (
              <ActionButton action={aiMoreAction} primary pendingText="Reading jobs...">
                Read {Math.min(8, count.unscored)} more jobs
              </ActionButton>
            )}
          </div>
        )}
      </section>

      <AutoSearch due={due} />
      {setup.length > 0 && <Setup items={setup} inline />}

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Stat n={count.ready} label="Ready to apply" href="/jobs?status=ready" />
        <Stat n={count.fresh} label="New to look at" href="/jobs?status=new" />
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
        <h2 className="text-xl font-semibold">Ready to apply</h2>
        <p className="text-sm text-muted">Strong matches with a tailored resume, cover note and answers waiting.</p>
        {ready.length ? (
          <JobRows jobs={ready} />
        ) : (
          <p className="card p-6 text-sm text-muted">
            Nothing yet. JobPilot tailors your resume for jobs scoring {profile.tailorThreshold} or more.
          </p>
        )}
      </section>

      {top.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-xl font-semibold">Other matches</h2>
            <Link href="/jobs" className="text-sm text-accent hover:underline">
              All jobs
            </Link>
          </div>
          <JobRows jobs={top} />
        </section>
      )}

      {run && run.errors.length > 0 && (
        <details className="text-xs text-muted">
          <summary>{run.errors.length} sources had problems on the last search</summary>
          <ul className="mt-2 list-disc space-y-0.5 pl-5">
            {run.errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </details>
      )}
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
      <p className="font-semibold text-warn">To get started</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </div>
  );
}
