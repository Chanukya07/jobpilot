import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { SignupForm } from "./SignupForm";

export const dynamic = "force-dynamic";

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const { deleted } = await searchParams;
  return (
    <AuthShell>
      {deleted && <p className="rounded-lg bg-accent-soft p-3 text-sm text-accent">Your account and data were deleted.</p>}
      <SignupForm needsCode={Boolean(process.env.SIGNUP_CODE)} />
      <p className="text-center text-sm text-muted">
        Have an account?{" "}
        <Link href="/login" className="font-medium text-accent hover:underline">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}
