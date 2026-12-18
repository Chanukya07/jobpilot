"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "@/app/actions";

export function ActionButton({
  action,
  children,
  pendingText = "Working...",
  primary,
  onDone,
  className = "",
}: {
  action: () => Promise<ActionResult>;
  children: React.ReactNode;
  pendingText?: string;
  primary?: boolean;
  onDone?: (r: ActionResult) => void;
  className?: string;
}) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        disabled={pending}
        className={`btn ${primary ? "btn-primary" : ""} ${className}`}
        onClick={() =>
          start(async () => {
            const r = await action();
            setResult(r);
            onDone?.(r);
          })
        }
      >
        {pending ? pendingText : children}
      </button>
      {result && (
        <span role="status" className={`text-xs ${result.ok ? "text-accent" : "text-bad"}`}>
          {result.message}
        </span>
      )}
    </span>
  );
}
