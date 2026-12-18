"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { autoRunAction } from "@/app/actions";

/** Runs the automatic search when a user opens the site and the last run is old. */
export function AutoSearch({ due }: { due: boolean }) {
  const router = useRouter();
  const started = useRef(false);
  const [state, setState] = useState<"idle" | "running" | "done" | "error">(due ? "running" : "idle");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!due || started.current) return;
    started.current = true;
    autoRunAction()
      .then((r) => {
        setState(r.ok ? "done" : "error");
        setMessage(r.message);
        if (r.ran) router.refresh();
      })
      .catch(() => {
        setState("error");
        setMessage("The search stopped early. It will try again on your next visit.");
      });
  }, [due, router]);

  if (state === "idle" || (state === "done" && !message)) return null;
  return (
    <div
      role="status"
      className={`rounded-xl border p-4 text-sm ${
        state === "error" ? "border-bad/30 bg-bad-soft text-bad" : "border-accent/30 bg-accent-soft text-accent"
      }`}
    >
      {state === "running" ? (
        <span className="flex items-center gap-2">
          <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-accent" />
          Searching job boards, reading descriptions and tailoring your resume. This takes a minute or two.
        </span>
      ) : (
        message
      )}
    </div>
  );
}
