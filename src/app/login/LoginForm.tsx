"use client";

import { useActionState } from "react";
import { login } from "@/app/actions";
import { FormStatus } from "@/components/FormStatus";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="card space-y-4 p-7">
      <h2 className="text-2xl font-semibold">Log in</h2>
      <input className="input" type="email" name="email" autoComplete="email" placeholder="Email" required autoFocus />
      <input className="input" type="password" name="password" autoComplete="current-password" placeholder="Password" required />
      <button className="btn btn-primary w-full justify-center" disabled={pending}>
        {pending ? "Checking..." : "Log in"}
      </button>
      <FormStatus state={state} />
    </form>
  );
}
