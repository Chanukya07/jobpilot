import { CompaniesForm, FiltersForm, ResumeForm } from "@/components/ProfileForms";
import { ago } from "@/lib/format";
import { llmReady } from "@/lib/llm";
import { getProfile } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const p = await getProfile();
  const errors = p.lastRefresh?.errors ?? [];
  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-4xl font-semibold">Profile</h1>
        <p className="mt-1 text-sm text-muted">
          AI: {llmReady() ? `Groq (${process.env.GROQ_MODEL || "llama-3.3-70b-versatile"})` : "not set up yet. Add GROQ_API_KEY in Vercel."}
        </p>
      </div>

      <section className="card space-y-4 p-6">
        <div>
          <h2 className="text-xl font-semibold">Your resume</h2>
          <p className="text-sm text-muted">Matching and tailoring only use what is written here. Nothing gets made up.</p>
        </div>
        <ResumeForm resumeText={p.resumeText} />
      </section>

      <section className="card space-y-4 p-6">
        <div>
          <h2 className="text-xl font-semibold">Search filters</h2>
          <p className="text-sm text-muted">Separate words with commas. Used on each refresh.</p>
        </div>
        <FiltersForm role={p.roleKeywords} location={p.locationKeywords} exclude={p.excludeKeywords} />
      </section>

      <section className="card space-y-4 p-6">
        <div>
          <h2 className="text-xl font-semibold">Company boards ({p.companies.length})</h2>
          <p className="text-sm text-muted">
            Jobs are pulled from these companies&apos; public job boards every morning.
            {p.lastRefresh ? ` Last refresh ${ago(p.lastRefresh.at)}: ${p.lastRefresh.seen} matching jobs.` : ""}
          </p>
        </div>
        <CompaniesForm companies={p.companies} errors={errors} />
        {errors.length > 0 && (
          <details className="text-xs text-bad">
            <summary className="cursor-pointer">{errors.length} board(s) failed on the last refresh</summary>
            <ul className="mt-2 list-disc space-y-0.5 pl-5">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </details>
        )}
      </section>
    </div>
  );
}
