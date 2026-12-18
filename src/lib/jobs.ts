import "server-only";
import { searchFor } from "./sources";
import { getJobs, getProfile, saveJobs, saveProfile, tryLock, unlock } from "./store";
import { llmReady, matchJob, tailorForJob } from "./llm";
import type { Job, Profile, RunLog } from "./types";

const STOP = new Set(
  "the and for with you your our are will have this that from into able work team role who what about their they them its can not but all any using use also such more most other experience years year strong good great skills knowledge ability".split(
    " ",
  ),
);
const words = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .split(/[^a-z0-9+#.]+/)
      .map((w) => w.replace(/\.+$/, ""))
      .filter((w) => w.length >= 2 && !STOP.has(w)),
  );

/** Cheap local overlap between resume and job text, so the AI reads the likeliest fits first. */
function prefit(resumeWords: Set<string>, job: Job) {
  const jw = words(`${job.title} ${job.description}`);
  if (!jw.size) return 0;
  let hit = 0;
  for (const w of jw) if (resumeWords.has(w)) hit++;
  return Math.round((100 * hit) / Math.max(40, jw.size));
}

/** Pull fresh jobs that fit this user's filters into their list. */
export async function searchForUser(userId: string, profile?: Profile) {
  const p = profile ?? (await getProfile(userId));
  const { jobs: fresh, errors } = await searchFor(p);
  const jobs = await getJobs(userId);
  const now = new Date().toISOString();
  const rw = words(p.resumeText);
  let added = 0;
  for (const raw of fresh) {
    const existing = jobs[raw.id];
    if (existing) {
      jobs[raw.id] = { ...existing, ...raw, status: existing.status, lastSeenAt: now };
    } else {
      added++;
      jobs[raw.id] = { ...raw, firstSeenAt: now, lastSeenAt: now, status: "new", updatedAt: now };
    }
    jobs[raw.id].prefit = prefit(rw, jobs[raw.id]);
  }
  await saveJobs(userId, jobs);
  return { found: fresh.length, added, errors };
}

type Budget = { score: number; tailor: number; deadline: number };

/** Score the likeliest unscored jobs, then tailor resumes for the strong matches. */
export async function aiPass(userId: string, profile: Profile, budget: Budget) {
  const errors: string[] = [];
  if (!llmReady() || !profile.resumeText.trim()) return { scored: 0, tailored: 0, errors };
  const jobs = await getJobs(userId);
  const open = (j: Job) => !["archived", "rejected"].includes(j.status);

  const toScore = Object.values(jobs)
    .filter((j) => open(j) && !j.match)
    .sort((a, b) => (b.prefit ?? 0) - (a.prefit ?? 0) || (b.postedAt ?? "").localeCompare(a.postedAt ?? ""))
    .slice(0, budget.score);
  let scored = 0;
  for (const job of toScore) {
    if (Date.now() > budget.deadline) break;
    try {
      job.match = await matchJob(profile.resumeText, job);
      scored++;
    } catch (e) {
      errors.push(`Scoring ${job.company}: ${(e as Error).message}`);
      if ((e as { status?: number }).status === 429) break; // rate limited: stop for this run
    }
  }

  const toTailor = Object.values(jobs)
    .filter((j) => open(j) && j.status === "new" && !j.tailored && (j.match?.score ?? 0) >= profile.tailorThreshold)
    .sort((a, b) => b.match!.score - a.match!.score)
    .slice(0, budget.tailor);
  let tailored = 0;
  for (const job of toTailor) {
    if (Date.now() > budget.deadline) break;
    try {
      job.tailored = await tailorForJob(profile.resumeText, job);
      job.status = "ready";
      tailored++;
    } catch (e) {
      errors.push(`Tailoring for ${job.company}: ${(e as Error).message}`);
      if ((e as { status?: number }).status === 429) break;
    }
  }

  // Merge into the latest copy so actions taken meanwhile are kept.
  const latest = await getJobs(userId);
  for (const j of [...toScore, ...toTailor]) {
    const cur = latest[j.id];
    if (!cur) continue;
    if (j.match) cur.match = j.match;
    if (j.tailored && !cur.tailored) {
      cur.tailored = j.tailored;
      if (cur.status === "new") cur.status = "ready";
    }
  }
  await saveJobs(userId, latest);
  return { scored, tailored, errors };
}

/** The whole automatic run for one user: search, score, tailor. */
export async function runForUser(userId: string, budget: Budget): Promise<RunLog> {
  const profile = await getProfile(userId);
  const s = await searchForUser(userId, profile);
  const a = await aiPass(userId, profile, budget);
  const log: RunLog = {
    at: new Date().toISOString(),
    found: s.found,
    added: s.added,
    scored: a.scored,
    tailored: a.tailored,
    errors: [...s.errors, ...a.errors].slice(0, 40),
  };
  const fresh = await getProfile(userId);
  fresh.lastRun = log;
  await saveProfile(userId, fresh);
  return log;
}

export const RUN_EVERY_MS = 6 * 60 * 60 * 1000;
const RUN_LOCK_MS = 5 * 60 * 1000;
export const isDue = (p: Profile) => !p.lastRun || Date.now() - new Date(p.lastRun.at).getTime() > RUN_EVERY_MS;

/** Only one automatic run per user at a time (two open tabs, or the daily job). */
export const runLock = (userId: string) => `locks/run-${userId}.json`;
export const claimRun = (userId: string) => tryLock(runLock(userId), RUN_LOCK_MS);
export const releaseRun = (userId: string) => unlock(runLock(userId));
