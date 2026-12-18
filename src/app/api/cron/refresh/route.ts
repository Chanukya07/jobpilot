import { NextResponse } from "next/server";
import { safeEqual } from "@/lib/auth";
import { refreshJobs, scoreBatch } from "@/lib/jobs";
import { llmReady } from "@/lib/llm";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || !(await safeEqual(auth, `Bearer ${secret}`))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const refresh = await refreshJobs();
  let score = null;
  if (llmReady()) {
    try {
      score = await scoreBatch(15);
    } catch (e) {
      score = { error: (e as Error).message };
    }
  }
  return NextResponse.json({ refresh: { added: refresh.added, seen: refresh.seen, errors: refresh.errors.length }, score });
}
