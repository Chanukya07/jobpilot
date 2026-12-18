import Link from "next/link";

export default function NotFound() {
  return (
    <div className="card p-8 text-center">
      <p>That page or job isn&apos;t here.</p>
      <Link href="/jobs" className="mt-3 inline-block text-accent hover:underline">
        Back to jobs
      </Link>
    </div>
  );
}
