"use client";

import { useTransition } from "react";
import { setStatusAction } from "@/app/actions";
import { STATUSES, STATUS_LABEL, type Status } from "@/lib/types";

export function StatusSelect({ id, status }: { id: string; status: Status }) {
  const [pending, start] = useTransition();
  return (
    <select
      aria-label="Status"
      className="input !w-auto !py-1 text-sm"
      defaultValue={status}
      disabled={pending}
      onChange={(e) => {
        const v = e.target.value as Status;
        start(async () => {
          await setStatusAction(id, v);
        });
      }}
    >
      {STATUSES.map((s) => (
        <option key={s} value={s}>
          {STATUS_LABEL[s]}
        </option>
      ))}
    </select>
  );
}
