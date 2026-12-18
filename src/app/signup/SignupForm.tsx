"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signup } from "@/app/actions";
import { FormStatus } from "@/components/FormStatus";

export function SignupForm({ needsCode }: { needsCode: boolean }) {
  const [state, action, pending] = useActionState(signup, null);
  return (
    <form action={action} className="card space-y-4 p-7">
      <h2 className="text-2xl font-semibold">Create your account</h2>
      <input className="input" name="name" autoComplete="name" placeholder="Full name" required autoFocus />
      <input className="input" type="email" name="email" autoComplete="email" placeholder="Email" required />
      <input
        className="input"
        type="password"
        name="password"
        autoComplete="new-password"
        placeholder="Password (8+ characters)"
        minLength={8}
        required
      />
      {needsCode && <input className="input" name="code" placeholder="Invite code" required />}
      <label className="flex items-start gap-2 text-xs text-muted">
        <input type="checkbox" name="agree" required className="mt-0.5" />
        <span>
          I agree that JobPilot stores my resume and sends it with job descriptions to an AI service to score and tailor it.{" "}
          <Link href="/privacy" className="underline">
            Details
          </Link>
        </span>
      </label>
      <button className="btn btn-primary w-full justify-center" disabled={pending}>
        {pending ? "Creating..." : "Create account"}
      </button>
      <FormStatus state={state} />
    </form>
  );
}
