import Link from "next/link";

export default function Privacy() {
  return (
    <main className="mx-auto max-w-2xl space-y-5 px-4 py-12 text-sm leading-relaxed">
      <Link href="/login" className="text-muted hover:text-ink">
        ← JobPilot
      </Link>
      <h1 className="text-4xl font-semibold">How JobPilot uses your data</h1>
      <p>
        <b>What we store.</b> Your name, email, a hashed password, your resume text, the contact details you enter, your job
        preferences, the jobs found for you, your notes, and the tailored resumes and cover notes made for you. It is kept in
        private storage on Vercel.
      </p>
      <p>
        <b>AI.</b> To score and tailor, your resume and each job description are sent to Groq&apos;s AI service. Nothing is sent to
        employers by JobPilot.
      </p>
      <p>
        <b>Job sources.</b> Jobs come from companies&apos; public job boards (Greenhouse, Lever, Ashby) and job search services
        (Arbeitnow, and Adzuna or Jooble where switched on). JobPilot does not collect jobs from LinkedIn, Naukri, Indeed or
        Wellfound, because their terms don&apos;t allow it.
      </p>
      <p>
        <b>Applying.</b> JobPilot never submits an application. You approve each one, and you press submit on the company&apos;s
        own site.
      </p>
      <p>
        <b>Deleting.</b> You can delete your account and all of its data at any time from the Profile page.
      </p>
    </main>
  );
}
