import "server-only";
import { get, put, del, list, BlobNotFoundError } from "@vercel/blob";
import { defaultProfile } from "./defaults";
import type { Account, Job, Profile } from "./types";

const PREFIX = "jobpilot/";

export async function readJson<T>(name: string, fallback: T): Promise<T> {
  try {
    const res = await get(PREFIX + name, { access: "private", useCache: false });
    if (!res || res.statusCode !== 200 || !res.stream) return fallback;
    const text = await new Response(res.stream).text();
    return JSON.parse(text) as T;
  } catch (err) {
    if (err instanceof BlobNotFoundError) return fallback;
    throw err;
  }
}

export async function writeJson(name: string, data: unknown) {
  await put(PREFIX + name, JSON.stringify(data), {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
  });
}

export async function removeJson(names: string[]) {
  if (names.length) await del(names.map((n) => PREFIX + n));
}

export async function listNames(prefix: string): Promise<string[]> {
  const out: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: PREFIX + prefix, cursor, limit: 1000 });
    out.push(...page.blobs.map((b) => b.pathname.slice(PREFIX.length)));
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return out;
}

export function storageReady() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

/* ---------- accounts ---------- */

export const accountPath = (id: string) => `accounts/${id}.json`;
export const emailPath = (emailKey: string) => `emails/${emailKey}.json`;
const userPath = (id: string, file: string) => `users/${id}/${file}`;

export const getAccount = (id: string) => readJson<Account | null>(accountPath(id), null);
export const saveAccount = (a: Account) => writeJson(accountPath(a.id), a);

export async function listAccountIds() {
  return (await listNames("accounts/")).map((n) => n.replace(/^accounts\//, "").replace(/\.json$/, ""));
}

/* ---------- per-user data ---------- */

export async function getProfile(userId: string): Promise<Profile> {
  const saved = await readJson<Partial<Profile>>(userPath(userId, "profile.json"), {});
  const base = defaultProfile();
  return { ...base, ...saved, contact: { ...base.contact, ...(saved.contact ?? {}) } };
}

export const saveProfile = (userId: string, p: Profile) => writeJson(userPath(userId, "profile.json"), p);

export const getJobs = (userId: string) => readJson<Record<string, Job>>(userPath(userId, "jobs.json"), {});

export async function saveJobs(userId: string, jobs: Record<string, Job>) {
  await writeJson(userPath(userId, "jobs.json"), prune(jobs));
}

/** Keep the file small: drop stale untouched jobs, cap the rest. */
function prune(jobs: Record<string, Job>) {
  const cutoff = Date.now() - 21 * 86400000;
  const keep = Object.values(jobs).filter(
    (j) => !["new", "archived"].includes(j.status) || j.match || new Date(j.lastSeenAt).getTime() > cutoff,
  );
  const active = keep.filter((j) => !["new", "archived"].includes(j.status));
  const rest = keep
    .filter((j) => ["new", "archived"].includes(j.status))
    .sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt))
    .slice(0, Math.max(0, 500 - active.length));
  return Object.fromEntries([...active, ...rest].map((j) => [j.id, j]));
}

export async function getJob(userId: string, id: string): Promise<Job | undefined> {
  return (await getJobs(userId))[id];
}

/** Read-modify-write one job. */
export async function updateJob(userId: string, id: string, patch: (job: Job) => Job | void): Promise<Job> {
  const jobs = await getJobs(userId);
  const job = jobs[id];
  if (!job) throw new Error("Job not found");
  const next = patch(job) ?? job;
  next.updatedAt = new Date().toISOString();
  jobs[id] = next;
  await saveJobs(userId, jobs);
  return next;
}

export async function deleteUserData(userId: string) {
  const files = await listNames(`users/${userId}/`);
  await removeJson(files);
}
