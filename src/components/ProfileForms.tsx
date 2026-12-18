"use client";

import { useActionState, useTransition } from "react";
import {
  addCompany,
  changePasswordAction,
  deleteAccountAction,
  removeCompany,
  saveContact,
  savePreferences,
  saveResumeText,
} from "@/app/actions";
import { FormStatus } from "@/components/FormStatus";
import { ADZUNA_COUNTRIES } from "@/lib/defaults";
import type { Company, Contact, Profile } from "@/lib/types";

export function ResumeForm({ resumeText }: { resumeText: string }) {
  const [state, action, pending] = useActionState(saveResumeText, null);
  return (
    <form action={action} className="space-y-3">
      <label className="block space-y-1">
        <span className="label">Upload your resume PDF</span>
        <input type="file" name="file" accept="application/pdf" className="block text-sm" />
      </label>
      <label className="block space-y-1">
        <span className="label">Or edit the text</span>
        <textarea name="resumeText" defaultValue={resumeText} className="input min-h-64 font-mono text-xs" />
      </label>
      <div className="flex items-center gap-3">
        <button className="btn btn-primary" disabled={pending}>
          {pending ? "Saving..." : "Save resume"}
        </button>
        <FormStatus state={state} />
      </div>
    </form>
  );
}

function Area({ name, label, value, rows = "min-h-16" }: { name: string; label: string; value: string[]; rows?: string }) {
  return (
    <label className="block space-y-1">
      <span className="label">{label}</span>
      <textarea name={name} defaultValue={value.join(", ")} className={`input ${rows}`} />
    </label>
  );
}

export function PreferencesForm({ p }: { p: Profile }) {
  const [state, action, pending] = useActionState(savePreferences, null);
  return (
    <form action={action} className="space-y-3">
      <Area name="searchTerms" label="Roles to search for (sent to job search sites, up to 5)" value={p.searchTerms} />
      <Area name="roleKeywords" label="Job title must include one of" value={p.roleKeywords} />
      <Area name="locationKeywords" label="Location must include one of (leave empty for anywhere)" value={p.locationKeywords} />
      <Area name="excludeKeywords" label="Skip titles with" value={p.excludeKeywords} />
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="allowRemote" defaultChecked={p.allowRemote} />
          Include remote jobs
        </label>
        <label className="space-y-1">
          <span className="label">Country for job search sites</span>
          <select name="country" defaultValue={p.country} className="input">
            {ADZUNA_COUNTRIES.map((c) => (
              <option key={c} value={c}>
                {c.toUpperCase()}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="label">Auto-tailor at match score</span>
          <input type="number" name="tailorThreshold" min={40} max={95} defaultValue={p.tailorThreshold} className="input" />
        </label>
      </div>
      <div className="flex items-center gap-3">
        <button className="btn btn-primary" disabled={pending}>
          {pending ? "Saving..." : "Save preferences"}
        </button>
        <FormStatus state={state} />
      </div>
    </form>
  );
}

export function ContactForm({ c }: { c: Contact }) {
  const [state, action, pending] = useActionState(saveContact, null);
  const field = (name: keyof Contact, label: string, type = "text") => (
    <label className="space-y-1">
      <span className="label">{label}</span>
      <input name={name} type={type} defaultValue={c[name]} className="input" />
    </label>
  );
  return (
    <form action={action} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {field("name", "Full name")}
        {field("email", "Email", "email")}
        {field("phone", "Phone", "tel")}
        {field("location", "City")}
        {field("linkedin", "LinkedIn link", "url")}
        {field("github", "GitHub link", "url")}
        {field("website", "Website or portfolio", "url")}
      </div>
      <div className="flex items-center gap-3">
        <button className="btn btn-primary" disabled={pending}>
          {pending ? "Saving..." : "Save details"}
        </button>
        <FormStatus state={state} />
      </div>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePasswordAction, null);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <label className="space-y-1">
        <span className="label">Current password</span>
        <input name="current" type="password" autoComplete="current-password" className="input" required />
      </label>
      <label className="space-y-1">
        <span className="label">New password</span>
        <input name="next" type="password" autoComplete="new-password" minLength={8} className="input" required />
      </label>
      <button className="btn" disabled={pending}>
        Change
      </button>
      <div className="sm:col-span-3">
        <FormStatus state={state} />
      </div>
    </form>
  );
}

export function DeleteForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState(deleteAccountAction, null);
  return (
    <form action={action} className="space-y-3">
      <p className="text-sm text-muted">
        This deletes your account, resume, saved jobs and tailored resumes for good. Type <b>{email}</b> to confirm.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <input name="confirm" className="input max-w-xs" autoComplete="off" />
        <button className="btn border-bad/40 text-bad" disabled={pending}>
          {pending ? "Deleting..." : "Delete my account"}
        </button>
      </div>
      <FormStatus state={state} />
    </form>
  );
}

export function CompaniesForm({ companies, shared, errors }: { companies: Company[]; shared: Company[]; errors: string[] }) {
  const [state, action, pending] = useActionState(addCompany, null);
  const [removing, start] = useTransition();
  const failed = new Set(errors.map((e) => e.split(" (")[0]));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {shared.map((c) => (
          <span
            key={`${c.ats}:${c.slug}`}
            className={`rounded-full border px-2.5 py-0.5 text-xs ${failed.has(c.name) ? "border-bad/40 bg-bad-soft" : "border-line text-muted"}`}
            title={`${c.ats} / ${c.slug}`}
          >
            {c.name}
          </span>
        ))}
      </div>
      <p className="label">Boards you added</p>
      {!companies.length && <p className="text-sm text-muted">None yet.</p>}
      <ul className="flex flex-wrap gap-2">
        {companies.map((c) => (
          <li
            key={`${c.ats}:${c.slug}`}
            className={`flex items-center gap-2 rounded-full border px-3 py-1 text-xs ${failed.has(c.name) ? "border-bad/40 bg-bad-soft" : "border-line bg-card"}`}
            title={`${c.ats} / ${c.slug}`}
          >
            <span className="font-medium">{c.name}</span>
            <span className="text-muted">{c.ats}</span>
            <button
              aria-label={`Remove ${c.name}`}
              className="text-muted hover:text-bad"
              disabled={removing}
              onClick={() => start(async () => void (await removeCompany(c.ats, c.slug)))}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <form action={action} className="grid gap-3 sm:grid-cols-[1fr_140px_1fr_auto] sm:items-end">
        <label className="space-y-1">
          <span className="label">Company</span>
          <input name="name" className="input" placeholder="Sarvam AI" />
        </label>
        <label className="space-y-1">
          <span className="label">Board</span>
          <select name="ats" className="input">
            <option value="greenhouse">Greenhouse</option>
            <option value="lever">Lever</option>
            <option value="ashby">Ashby</option>
          </select>
        </label>
        <label className="space-y-1">
          <span className="label">Board short name</span>
          <input name="slug" className="input" placeholder="from the careers link" />
        </label>
        <button className="btn" disabled={pending}>
          Add
        </button>
      </form>
      <p className="text-xs text-muted">
        The short name is in the company&apos;s careers link: job-boards.greenhouse.io/<b>name</b>, jobs.lever.co/<b>name</b> or
        jobs.ashbyhq.com/<b>name</b>.
      </p>
      <FormStatus state={state} />
    </div>
  );
}
