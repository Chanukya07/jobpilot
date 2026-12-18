import Link from "next/link";

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto grid min-h-screen max-w-5xl items-center gap-10 px-4 py-12 md:grid-cols-[1.1fr_1fr]">
      <section className="space-y-5">
        <h1 className="text-5xl font-semibold leading-tight">JobPilot</h1>
        <p className="text-lg text-muted">Your job hunt on autopilot, with you in charge of every application.</p>
        <ul className="space-y-2 text-sm">
          <li>
            <b>Searches for you.</b> Company job boards and job search sites, every day and each time you visit.
          </li>
          <li>
            <b>Reads every description.</b> AI scores each job against your resume and says why it fits and what&apos;s missing.
          </li>
          <li>
            <b>Tailors your resume.</b> A one-page PDF, cover note and answers for each strong match, from your real resume only.
          </li>
          <li>
            <b>You approve and submit.</b> One tap opens the company&apos;s form with everything ready to upload and paste.
          </li>
        </ul>
        <Link href="/privacy" className="text-xs text-muted underline">
          How your data is used
        </Link>
      </section>
      <div className="space-y-4">{children}</div>
    </main>
  );
}
