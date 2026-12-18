"use client";

import { useState, useTransition } from "react";
import { setStatusAction } from "@/app/actions";
import { CopyButton } from "@/components/CopyButton";
import type { Contact, Job } from "@/lib/types";

const FIELDS: [keyof Contact, string][] = [
  ["name", "Name"],
  ["email", "Email"],
  ["phone", "Phone"],
  ["location", "Location"],
  ["linkedin", "LinkedIn"],
  ["github", "GitHub"],
  ["website", "Website"],
];

export function ApplyPanel({ job, contact }: { job: Job; contact: Contact }) {
  const [pending, start] = useTransition();
  const [status, setStatus] = useState(job.status);
  const t = job.tailored;
  const pdfHref = `/api/resume/${encodeURIComponent(job.id)}`;

  const set = (s: Job["status"], open?: boolean) =>
    start(async () => {
      if (open && job.applyUrl) window.open(job.applyUrl, "_blank", "noopener,noreferrer");
      const r = await setStatusAction(job.id, s);
      if (r.ok) setStatus(s);
    });

  if (["applied", "interview", "offer"].includes(status))
    return (
      <p className="text-sm">
        Applied
        {job.appliedAt ? ` on ${new Date(job.appliedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : ""}. Move
        it on the tracker as you hear back.
      </p>
    );

  return (
    <div className="space-y-4 text-sm">
      {!t ? (
        <p className="text-warn">The apply kit appears once your resume is tailored for this job.</p>
      ) : (
        <>
          <ol className="list-decimal space-y-1 pl-5 text-muted">
            <li>Download your tailored resume.</li>
            <li>Approve: the company&apos;s form opens in a new tab.</li>
            <li>Upload the resume, copy the fields below, and press submit there.</li>
          </ol>
          <a className="btn w-full justify-center" href={pdfHref} download>
            Download tailored resume (PDF)
          </a>
          <ul className="divide-y divide-line rounded-lg border border-line">
            {FIELDS.filter(([k]) => contact[k]).map(([k, label]) => (
              <li key={k} className="flex items-center justify-between gap-2 px-3 py-1.5">
                <span className="min-w-0">
                  <span className="label mr-2">{label}</span>
                  <span className="break-all">{contact[k]}</span>
                </span>
                <CopyButton text={contact[k]} />
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="flex flex-wrap gap-2">
        {status !== "approved" ? (
          <button className="btn btn-primary" disabled={pending || !job.applyUrl} onClick={() => set("approved", true)}>
            Approve and open the form
          </button>
        ) : (
          job.applyUrl && (
            <a className="btn" href={job.applyUrl} target="_blank" rel="noopener noreferrer">
              Open the form again
            </a>
          )
        )}
        <button className="btn" disabled={pending} onClick={() => set("applied")}>
          I submitted it
        </button>
        <button className="btn" disabled={pending} onClick={() => set("archived")}>
          Not for me
        </button>
      </div>
      <p className="text-xs text-muted">
        JobPilot never submits for you. Company forms need your own final check, and their sites don&apos;t allow bots to apply.
      </p>
    </div>
  );
}
