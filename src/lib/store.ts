import "server-only";
import { get, put, BlobNotFoundError } from "@vercel/blob";
import { DEFAULT_PROFILE } from "./defaults";
import type { Job, Profile } from "./types";

const PREFIX = "jobpilot/";

async function readJson<T>(name: string, fallback: T): Promise<T> {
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

async function writeJson(name: string, data: unknown) {
  await put(PREFIX + name, JSON.stringify(data), {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
  });
}

export function storageReady() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

export async function getProfile(): Promise<Profile> {
  const saved = await readJson<Partial<Profile>>("profile.json", {});
  return { ...DEFAULT_PROFILE, ...saved };
}

export async function saveProfile(profile: Profile) {
  await writeJson("profile.json", profile);
}

export async function getJobs(): Promise<Record<string, Job>> {
  return readJson<Record<string, Job>>("jobs.json", {});
}

export async function saveJobs(jobs: Record<string, Job>) {
  await writeJson("jobs.json", jobs);
}

export async function getJob(id: string): Promise<Job | undefined> {
  const jobs = await getJobs();
  return jobs[id];
}

/** Read-modify-write one job. */
export async function updateJob(id: string, patch: (job: Job) => Job | void): Promise<Job> {
  const jobs = await getJobs();
  const job = jobs[id];
  if (!job) throw new Error("Job not found");
  const next = patch(job) ?? job;
  next.updatedAt = new Date().toISOString();
  jobs[id] = next;
  await saveJobs(jobs);
  return next;
}
