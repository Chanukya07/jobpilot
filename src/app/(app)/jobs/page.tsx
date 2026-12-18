import Link from "next/link";
import { JobRows } from "@/components/JobRows";
import { requireUser } from "@/lib/session";
import { getJobs } from "@/lib/store";
import { SOURCE_LABEL, STATUSES, STATUS_LABEL, type Source, type Status } from "@/lib/types";

export const dynamic = "force-dynamic";

type SP = Promise<{ status?: string; min?: string; source?: string; q?: string; sort?: string }>;

export default async function JobsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const status = sp.status ?? "open";
  const min = Number(sp.min ?? 0) || 0;
  const q = (sp.q ?? "").trim().toLowerCase();
  const sort = sp.sort ?? "score";
  const user = await requireUser();
  const jobs = Object.values(await getJobs(user.id))
    .filter((j) =>
      status === "open" ? ["new", "ready", "approved"].includes(j.status) : status === "all" ? true : j.status === status,
    )
    .filter((j) => (min ? (j.match?.score ?? -1) >= min : true))
    .filter((j) => (sp.source ? j.source === sp.source : true))
    .filter((j) => (q ? `${j.title} ${j.company} ${j.location}`.toLowerCase().includes(q) : true))
    .sort((a, b) =>
      sort === "date"
        ? (b.postedAt ?? b.firstSeenAt).localeCompare(a.postedAt ?? a.firstSeenAt)
        : (b.match?.score ?? -1) - (a.match?.score ?? -1) || (b.postedAt ?? "").localeCompare(a.postedAt ?? ""),
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-4xl font-semibold">Jobs</h1>
        <Link href="/profile" className="text-sm text-accent hover:underline">
          Change what JobPilot searches for
        </Link>
      </div>
      <form className="card flex flex-wrap items-end gap-3 p-4" method="get">
        <Field label="Search">
          <input className="input" name="q" defaultValue={sp.q} placeholder="Title, company, city" />
        </Field>
        <Field label="Status">
          <select className="input" name="status" defaultValue={status}>
            <option value="open">Open (new, ready, approved)</option>
            <option value="all">All</option>
            {STATUSES.map((s: Status) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Min score">
          <select className="input" name="min" defaultValue={String(min)}>
            {[0, 40, 55, 70, 85].map((n) => (
              <option key={n} value={n}>
                {n ? `${n}+` : "Any"}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Source">
          <select className="input" name="source" defaultValue={sp.source ?? ""}>
            <option value="">Any</option>
            {(Object.keys(SOURCE_LABEL) as Source[]).map((s) => (
              <option key={s} value={s}>
                {SOURCE_LABEL[s]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Sort">
          <select className="input" name="sort" defaultValue={sort}>
            <option value="score">Best match</option>
            <option value="date">Newest</option>
          </select>
        </Field>
        <button className="btn btn-primary">Filter</button>
      </form>
      <p className="text-sm text-muted">{jobs.length} jobs</p>
      {jobs.length ? <JobRows jobs={jobs.slice(0, 300)} /> : <p className="card p-6 text-sm text-muted">No jobs match these filters.</p>}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex min-w-36 flex-1 flex-col gap-1">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}
