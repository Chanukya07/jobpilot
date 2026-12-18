"use client";

import { useActionState } from "react";
import { addManualJob } from "@/app/actions";
import { FormStatus } from "@/components/FormStatus";

export default function AddJob() {
  const [state, action, pending] = useActionState(addManualJob, null);
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-4xl font-semibold">Paste a job</h1>
        <p className="mt-2 text-sm text-muted">
          For LinkedIn, Naukri, Indeed and Wellfound. Their terms don&apos;t allow bots, so JobPilot never reads those sites. Copy the
          job description here and it will score the job and tailor your resume. You apply on the site yourself.
        </p>
      </div>
      <form action={action} className="card space-y-4 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="label">Site</span>
            <select name="source" className="input" defaultValue="linkedin">
              <option value="linkedin">LinkedIn</option>
              <option value="naukri">Naukri</option>
              <option value="indeed">Indeed</option>
              <option value="wellfound">Wellfound</option>
              <option value="other">Other</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="label">Location</span>
            <input name="location" className="input" placeholder="Bengaluru / Remote" />
          </label>
          <label className="space-y-1">
            <span className="label">Company</span>
            <input name="company" className="input" required />
          </label>
          <label className="space-y-1">
            <span className="label">Job title</span>
            <input name="title" className="input" required />
          </label>
        </div>
        <label className="block space-y-1">
          <span className="label">Link to the posting (optional)</span>
          <input name="url" className="input" type="url" placeholder="https://..." />
        </label>
        <label className="block space-y-1">
          <span className="label">Full job description</span>
          <textarea name="description" className="input min-h-72" required minLength={80} />
        </label>
        <div className="flex items-center gap-3">
          <button className="btn btn-primary" disabled={pending}>
            {pending ? "Saving..." : "Save job"}
          </button>
          <FormStatus state={state} />
        </div>
      </form>
    </div>
  );
}
