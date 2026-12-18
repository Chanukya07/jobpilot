import { NextResponse } from "next/server";
import { safeEqual } from "@/lib/auth";
import { claimRun, releaseRun, runForUser } from "@/lib/jobs";
import { pruneCache } from "@/lib/sources";
import { getProfile, listAccountIds } from "@/lib/store";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Daily: run the automatic search for every user, the ones waiting longest first, until time runs out. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || !(await safeEqual(auth, `Bearer ${secret}`))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const stopAt = Date.now() + 260_000;
  const ids = await listAccountIds();
  const profiles = await Promise.all(ids.map(async (id) => ({ id, p: await getProfile(id).catch(() => null) })));
  const queue = profiles
    .filter((x) => x.p)
    .sort((a, b) => (a.p!.lastRun?.at ?? "").localeCompare(b.p!.lastRun?.at ?? ""));
  let done = 0;
  const errors: string[] = [];
  for (const { id } of queue) {
    if (Date.now() > stopAt - 30_000) break;
    if (!(await claimRun(id))) continue; // the user's own visit is already running it
    try {
      await runForUser(id, { score: 6, tailor: 2, deadline: Math.min(stopAt, Date.now() + 60_000) });
      done++;
    } catch (e) {
      errors.push((e as Error).message);
    } finally {
      await releaseRun(id);
    }
  }
  const pruned = await pruneCache().catch(() => 0);
  return NextResponse.json({ users: ids.length, ran: done, errors: errors.length, pruned });
}
