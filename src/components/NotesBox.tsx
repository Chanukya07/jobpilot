"use client";

import { useState, useTransition } from "react";
import { saveNotesAction } from "@/app/actions";

export function NotesBox({ id, initial }: { id: string; initial?: string }) {
  const [value, setValue] = useState(initial ?? "");
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2">
      <textarea
        className="input min-h-24"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Recruiter name, referral, interview dates..."
      />
      <div className="flex items-center gap-3">
        <button
          className="btn"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await saveNotesAction(id, value);
              setMsg(r.message);
            })
          }
        >
          Save notes
        </button>
        <span className="text-xs text-muted">{msg}</span>
      </div>
    </div>
  );
}
