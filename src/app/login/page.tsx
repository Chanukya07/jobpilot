"use client";

import { useActionState } from "react";
import { login } from "@/app/actions";
import { FormStatus } from "@/components/FormStatus";

export default function LoginPage() {
  const [state, action, pending] = useActionState(login, null);
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <form action={action} className="card w-full max-w-sm space-y-4 p-7">
        <div>
          <h1 className="text-3xl font-semibold">JobPilot</h1>
          <p className="mt-1 text-sm text-muted">Your private job hunt. Enter your password.</p>
        </div>
        <input className="input" type="password" name="password" autoComplete="current-password" placeholder="Password" required autoFocus />
        <button className="btn btn-primary w-full justify-center" disabled={pending}>
          {pending ? "Checking..." : "Sign in"}
        </button>
        <FormStatus state={state} />
      </form>
    </main>
  );
}
