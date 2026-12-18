import { CompaniesForm, ContactForm, DeleteForm, PasswordForm, PreferencesForm, ResumeForm } from "@/components/ProfileForms";
import { ago } from "@/lib/format";
import { SHARED_COMPANIES } from "@/lib/defaults";
import { adzunaReady, joobleCountry, joobleReady } from "@/lib/sources";
import { requireUser } from "@/lib/session";
import { getProfile } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const { welcome } = await searchParams;
  const user = await requireUser();
  const p = await getProfile(user.id);
  const errors = p.lastRun?.errors ?? [];
  const feeds = [
    `${SHARED_COMPANIES.length + p.extraCompanies.length} company job boards`,
    "Arbeitnow",
    adzunaReady() ? `Adzuna (${p.country.toUpperCase()})` : null,
    joobleReady() && p.country === joobleCountry() ? "Jooble" : null,
  ].filter(Boolean);

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-4xl font-semibold">Profile</h1>
        {welcome ? (
          <p className="mt-2 rounded-lg bg-accent-soft p-3 text-sm text-accent">
            Welcome{user.name ? `, ${user.name.split(" ")[0]}` : ""}. Upload your resume below, check the roles you want, then open
            Today. JobPilot starts searching straight away.
          </p>
        ) : (
          <p className="mt-1 text-sm text-muted">
            {p.lastRun ? `Last search ${ago(p.lastRun.at)}.` : "No search yet."} Searching: {feeds.join(", ")}.
          </p>
        )}
      </div>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="card space-y-3 p-6">
          <h2 className="text-xl font-semibold">Resume</h2>
          <p className="text-sm text-muted">The AI reads this to score jobs and tailor your resume. It never adds anything that isn&apos;t here.</p>
          <ResumeForm resumeText={p.resumeText} />
        </div>
        <div className="space-y-6">
          <div className="card space-y-3 p-6">
            <h2 className="text-xl font-semibold">What to search for</h2>
            <PreferencesForm p={p} />
          </div>
        </div>
      </section>

      <section className="card space-y-3 p-6">
        <h2 className="text-xl font-semibold">Contact details for applications</h2>
        <p className="text-sm text-muted">Shown in each apply kit with copy buttons, so filling a form is quick.</p>
        <ContactForm c={p.contact} />
      </section>

      <section className="card space-y-3 p-6">
        <h2 className="text-xl font-semibold">Company boards</h2>
        <p className="text-sm text-muted">
          Every search covers these companies&apos; public job boards. Add any company that uses Greenhouse, Lever or Ashby.
          Red ones failed on your last search.
        </p>
        <CompaniesForm companies={p.extraCompanies} shared={SHARED_COMPANIES} errors={errors} />
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="card space-y-3 p-6">
          <h2 className="text-xl font-semibold">Password</h2>
          <PasswordForm />
        </div>
        <div className="card space-y-3 border-bad/30 p-6">
          <h2 className="text-xl font-semibold">Delete account</h2>
          <DeleteForm email={user.email} />
        </div>
      </section>
    </div>
  );
}
