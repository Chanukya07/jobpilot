import Link from "next/link";
import { notFound } from "next/navigation";
import { scoreJobAction, tailorAction } from "@/app/actions";
import { ActionButton } from "@/components/ActionButton";
import { ApplyPanel } from "@/components/ApplyPanel";
import { CopyButton } from "@/components/CopyButton";
import { NotesBox } from "@/components/NotesBox";
import { SourceCredit } from "@/components/SourceCredit";
import { ScoreBadge } from "@/components/ScoreBadge";
import { StatusSelect } from "@/components/StatusSelect";
import { ago } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { getJob, getProfile } from "@/lib/store";
import { SOURCE_LABEL } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: raw } = await params;
  const id = decodeURIComponent(raw);
  const user = await requireUser();
  const [job, profile] = await Promise.all([getJob(user.id, id), getProfile(user.id)]);
  if (!job) notFound();
  const m = job.match;
  const t = job.tailored;
  const score = scoreJobAction.bind(null, id);
  const tailor = tailorAction.bind(null, id);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
      <div className="min-w-0 space-y-8">
        <header className="space-y-3">
          <Link href="/jobs" className="text-sm text-muted hover:text-ink">
            ← Jobs
          </Link>
          <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">{job.title}</h1>
          <p className="text-muted">
            <span className="font-medium text-ink">{job.company}</span>
            {job.location ? ` · ${job.location}` : ""} · {SOURCE_LABEL[job.source]}
            {job.postedAt ? ` · posted ${ago(job.postedAt)}` : ""}
          </p>
          <SourceCredit source={job.source} />
          <div className="flex flex-wrap items-center gap-2">
            <StatusSelect id={job.id} status={job.status} />
            {job.url && (
              <a className="btn" href={job.url} target="_blank" rel="noopener noreferrer">
                View posting
              </a>
            )}
          </div>
        </header>

        <section className="card space-y-4 p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-semibold">Tailored application</h2>
            <ActionButton action={tailor} primary pendingText="Tailoring, about 20 seconds...">
              {t ? "Tailor again" : "Tailor now"}
            </ActionButton>
          </div>
          {!t ? (
            <p className="text-sm text-muted">
              JobPilot tailors automatically when a job scores {profile.tailorThreshold} or more. You can also tailor this one now:
              a one-page resume from your real resume only, plus a cover note and answers to common form questions.
            </p>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-3">
                <a className="btn btn-primary" href={`/api/resume/${encodeURIComponent(job.id)}`} download>
                  Download resume (PDF)
                </a>
                <span className="text-xs text-muted">Tailored {ago(t.tailoredAt)}</span>
              </div>
              {t.changes.length > 0 && (
                <div>
                  <p className="label">What changed</p>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                    {t.changes.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div>
                <div className="flex items-center justify-between">
                  <p className="label">Cover note</p>
                  <CopyButton text={t.coverNote} />
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{t.coverNote}</p>
              </div>
              {t.answers.map((a) => (
                <div key={a.question}>
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold">{a.question}</p>
                    <CopyButton text={a.answer} />
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-muted">{a.answer}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Job description</h2>
          {job.snippet && (
            <p className="text-sm text-muted">This site only shares a short preview. The full description is on the posting.</p>
          )}
          <div className="card whitespace-pre-wrap p-6 text-sm leading-relaxed">{job.description || "No description."}</div>
        </section>
      </div>

      <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start">
        <section className="card space-y-4 p-5">
          <div className="flex items-center gap-4">
            <ScoreBadge score={m?.score} size="lg" />
            <div className="min-w-0">
              <p className="label">AI match</p>
              <p className="text-sm">{m ? m.verdict : "Not scored yet."}</p>
            </div>
          </div>
          {m && (
            <div className="space-y-3 text-sm">
              {m.reasons.length > 0 && (
                <div>
                  <p className="font-semibold text-accent">Why it fits</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">
                    {m.reasons.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}
              {m.missing.length > 0 && (
                <div>
                  <p className="font-semibold text-warn">Gaps</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">
                    {m.missing.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}
              {m.keywords.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {m.keywords.map((k) => (
                    <span key={k} className="rounded-full bg-paper px-2 py-0.5 text-xs">
                      {k}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
          <ActionButton action={score} pendingText="Scoring...">
            {m ? "Score again" : "Score this job"}
          </ActionButton>
        </section>

        <section className="card space-y-3 p-5">
          <h2 className="text-lg font-semibold">Apply</h2>
          <ApplyPanel job={job} contact={profile.contact} />
        </section>

        <section className="card space-y-3 p-5">
          <h2 className="text-lg font-semibold">Notes</h2>
          <NotesBox id={job.id} initial={job.notes} />
        </section>
      </aside>
    </div>
  );
}
