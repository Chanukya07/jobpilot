import "server-only";
import { fetchAll } from "./sources";
import { getJobs, getProfile, saveJobs, saveProfile } from "./store";
import { matchJob } from "./llm";
import type { Job } from "./types";

export async function refreshJobs() {
  const profile = await getProfile();
  const { jobs: fresh, total, errors } = await fetchAll(profile);
  const jobs = await getJobs();
  const now = new Date().toISOString();
  let added = 0;
  for (const raw of fresh) {
    const existing = jobs[raw.id];
    if (existing) {
      jobs[raw.id] = { ...existing, ...raw, status: existing.status, lastSeenAt: now };
    } else {
      added++;
      jobs[raw.id] = { ...raw, firstSeenAt: now, lastSeenAt: now, status: "new", updatedAt: now };
    }
  }
  await saveJobs(jobs);
  profile.lastRefresh = { at: now, added, seen: fresh.length, errors };
  await saveProfile(profile);
  return { added, seen: fresh.length, total, errors };
}

/** Score up to `limit` unscored, open jobs. Small concurrency to stay under free rate limits. */
export async function scoreBatch(limit = 8) {
  const profile = await getProfile();
  if (!profile.resumeText.trim()) throw new Error("Add your resume on the Profile page first.");
  const jobs = await getJobs();
  const queue = Object.values(jobs)
    .filter((j) => !j.match && !["archived", "rejected"].includes(j.status))
    .sort((a, b) => (b.postedAt ?? b.firstSeenAt).localeCompare(a.postedAt ?? a.firstSeenAt))
    .slice(0, limit);
  const results: Record<string, Job["match"]> = {};
  const errors: string[] = [];
  let i = 0;
  await Promise.all(
    Array.from({ length: 2 }, async () => {
      while (i < queue.length) {
        const job = queue[i++];
        try {
          results[job.id] = await matchJob(profile.resumeText, job);
        } catch (e) {
          errors.push(`${job.company}: ${(e as Error).message}`);
        }
      }
    }),
  );
  const latest = await getJobs();
  for (const [id, m] of Object.entries(results)) if (latest[id]) latest[id].match = m;
  await saveJobs(latest);
  const remaining = Object.values(latest).filter((j) => !j.match && !["archived", "rejected"].includes(j.status)).length;
  return { scored: Object.keys(results).length, remaining, errors };
}
