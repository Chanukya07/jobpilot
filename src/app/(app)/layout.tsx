import Link from "next/link";
import { logout } from "@/app/actions";
import { requireUser } from "@/lib/session";

const NAV = [
  { href: "/", label: "Today" },
  { href: "/jobs", label: "Jobs" },
  { href: "/board", label: "Tracker" },
  { href: "/profile", label: "Profile" },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
      <header className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-line py-5">
        <Link href="/" className="flex items-baseline gap-2">
          <span className="font-display text-2xl font-semibold">JobPilot</span>
          <span className="text-xs text-muted">search · match · tailor · apply</span>
        </Link>
        <nav className="flex flex-wrap items-center gap-1 text-sm">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="rounded-md px-3 py-1.5 font-medium text-muted hover:bg-card hover:text-ink">
              {n.label}
            </Link>
          ))}
          <span className="hidden px-2 text-xs text-muted sm:inline">{user.name || user.email}</span>
          <form action={logout}>
            <button className="rounded-md px-3 py-1.5 text-muted hover:text-ink">Log out</button>
          </form>
        </nav>
      </header>
      <main className="pt-8">{children}</main>
    </div>
  );
}
