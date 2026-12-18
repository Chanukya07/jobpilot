"use client";

import { useState, useTransition } from "react";
import { setStatusAction } from "@/app/actions";
import { SOURCE_LABEL, type Job, MANUAL_ONLY, type ManualSource } from "@/lib/types";

export function ApplyPanel({ job, hasTailored }: { job: Job; hasTailored: boolean }) {
  const [pending, start] = useTransition();
  const [status, setStatus] = useState(job.status);
  const manual = MANUAL_ONLY.includes(job.source as ManualSource);
  const site = SOURCE_LABEL[job.source];

  const set = (s: Job["status"], open?: boolean) =>
    start(async () => {
      if (open && job.applyUrl) window.open(job.applyUrl, "_blank", "noopener,noreferrer");
      const r = await setStatusAction(job.id, s);
      if (r.ok) setStatus(s);
    });

  if (["applied", "interview", "offer"].includes(status))
    return (
      <p className="text-sm">
        Applied{job.appliedAt ? ` on ${new Date(job.appliedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : ""}. Move it on
        the tracker as you hear back.
      </p>
    );

  return (
    <div className="space-y-3 text-sm">
      {manual ? (
        <p className="text-muted">
          {site}&apos;s terms don&apos;t allow bots, so JobPilot never applies there. Open the posting on {site}, apply with your tailored
          resume, then mark it applied here.
        </p>
      ) : (
        <p className="text-muted">
          Approving opens the company&apos;s application form in a new tab. Upload your tailored resume, paste the answers, and press
          submit yourself.
        </p>
      )}
      {!hasTailored && <p className="text-warn">Tailor your resume first so the files are ready.</p>}
      <div className="flex flex-wrap gap-2">
        {status !== "approved" ? (
          <button className="btn btn-primary" disabled={pending} onClick={() => set("approved", true)}>
            {manual ? `Approve and open ${site}` : "Approve and open the form"}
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
    </div>
  );
}
