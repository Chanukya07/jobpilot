"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { makeSessionToken, safeEqual, SESSION_COOKIE } from "@/lib/auth";
import { refreshJobs, scoreBatch } from "@/lib/jobs";
import { matchJob, tailorForJob } from "@/lib/llm";
import { getJobs, getProfile, saveJobs, saveProfile, updateJob } from "@/lib/store";
import { MANUAL_ONLY, STATUSES, type Ats, type ManualSource, type Status } from "@/lib/types";

export type ActionResult = { ok: boolean; message: string };

function fail(e: unknown): ActionResult {
  return { ok: false, message: (e as Error)?.message || "Something went wrong." };
}

export async function login(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const pw = process.env.APP_PASSWORD;
  if (!pw) return { ok: false, message: "APP_PASSWORD is not set in Vercel yet." };
  const given = String(form.get("password") ?? "");
  if (!(await safeEqual(given, pw))) return { ok: false, message: "That password is not right." };
  const jar = await cookies();
  jar.set(SESSION_COOKIE, await makeSessionToken(pw), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  redirect("/");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}

export async function refreshAction(): Promise<ActionResult> {
  try {
    const r = await refreshJobs();
    revalidatePath("/", "layout");
    const err = r.errors.length ? ` ${r.errors.length} board(s) failed; see Profile.` : "";
    return { ok: true, message: `Found ${r.seen} matching jobs, ${r.added} new.${err}` };
  } catch (e) {
    return fail(e);
  }
}

export async function scoreBatchAction(): Promise<ActionResult> {
  try {
    const r = await scoreBatch(8);
    revalidatePath("/", "layout");
    const err = r.errors.length ? ` ${r.errors.length} failed: ${r.errors[0]}` : "";
    return { ok: r.errors.length === 0 || r.scored > 0, message: `Scored ${r.scored}. ${r.remaining} left to score.${err}` };
  } catch (e) {
    return fail(e);
  }
}

export async function scoreJobAction(id: string): Promise<ActionResult> {
  try {
    const profile = await getProfile();
    if (!profile.resumeText.trim()) throw new Error("Add your resume on the Profile page first.");
    const jobs = await getJobs();
    if (!jobs[id]) throw new Error("Job not found");
    const m = await matchJob(profile.resumeText, jobs[id]);
    await updateJob(id, (j) => {
      j.match = m;
    });
    revalidatePath(`/jobs/${encodeURIComponent(id)}`);
    return { ok: true, message: `Match score: ${m.score}` };
  } catch (e) {
    return fail(e);
  }
}

export async function tailorAction(id: string): Promise<ActionResult> {
  try {
    const profile = await getProfile();
    if (!profile.resumeText.trim()) throw new Error("Add your resume on the Profile page first.");
    const jobs = await getJobs();
    const job = jobs[id];
    if (!job) throw new Error("Job not found");
    const [t, m] = await Promise.all([
      tailorForJob(profile.resumeText, job),
      job.match ? Promise.resolve(job.match) : matchJob(profile.resumeText, job),
    ]);
    await updateJob(id, (j) => {
      j.tailored = t;
      j.match = m;
      if (j.status === "new") j.status = "saved";
    });
    revalidatePath(`/jobs/${encodeURIComponent(id)}`);
    return { ok: true, message: "Tailored resume, cover note and answers are ready." };
  } catch (e) {
    return fail(e);
  }
}

export async function setStatusAction(id: string, status: Status): Promise<ActionResult> {
  try {
    if (!STATUSES.includes(status)) throw new Error("Unknown status");
    const now = new Date().toISOString();
    await updateJob(id, (j) => {
      j.status = status;
      if (status === "approved") j.approvedAt = now;
      if (status === "applied") j.appliedAt = now;
    });
    revalidatePath("/", "layout");
    return { ok: true, message: "Updated." };
  } catch (e) {
    return fail(e);
  }
}

export async function saveNotesAction(id: string, notes: string): Promise<ActionResult> {
  try {
    await updateJob(id, (j) => {
      j.notes = notes.slice(0, 4000);
    });
    return { ok: true, message: "Notes saved." };
  } catch (e) {
    return fail(e);
  }
}

export async function addManualJob(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const source = String(form.get("source") ?? "other") as ManualSource;
  const company = String(form.get("company") ?? "").trim();
  const title = String(form.get("title") ?? "").trim();
  const description = String(form.get("description") ?? "").trim();
  const url = String(form.get("url") ?? "").trim();
  const location = String(form.get("location") ?? "").trim();
  if (!MANUAL_ONLY.includes(source)) return { ok: false, message: "Pick a site." };
  if (!company || !title || description.length < 80)
    return { ok: false, message: "Add the company, the title and the full job description." };
  if (url && !/^https?:\/\//i.test(url)) return { ok: false, message: "The link should start with https://" };
  const now = new Date().toISOString();
  const id = `manual:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const jobs = await getJobs();
  jobs[id] = {
    id,
    source,
    company,
    title,
    location,
    url,
    applyUrl: url,
    description: description.slice(0, 20000),
    firstSeenAt: now,
    lastSeenAt: now,
    status: "saved",
    updatedAt: now,
  };
  await saveJobs(jobs);
  revalidatePath("/", "layout");
  redirect(`/jobs/${encodeURIComponent(id)}`);
}

export async function saveResumeText(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  try {
    const file = form.get("file");
    let text = String(form.get("resumeText") ?? "");
    if (file instanceof File && file.size > 0) {
      if (file.size > 5_000_000) throw new Error("That file is over 5 MB.");
      const { extractText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
      const out = await extractText(pdf, { mergePages: true });
      text = Array.isArray(out.text) ? out.text.join("\n") : out.text;
    }
    text = text.trim();
    if (text.length < 200) throw new Error("That resume text looks too short. Paste the full text or upload the PDF.");
    const profile = await getProfile();
    profile.resumeText = text.slice(0, 20000);
    await saveProfile(profile);
    revalidatePath("/profile");
    return { ok: true, message: "Resume saved." };
  } catch (e) {
    return fail(e);
  }
}

const splitList = (v: FormDataEntryValue | null) =>
  String(v ?? "")
    .split(/[,\n]/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

export async function saveFilters(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  try {
    const profile = await getProfile();
    profile.roleKeywords = splitList(form.get("roleKeywords"));
    profile.locationKeywords = splitList(form.get("locationKeywords"));
    profile.excludeKeywords = splitList(form.get("excludeKeywords"));
    if (!profile.roleKeywords.length) throw new Error("Keep at least one role keyword.");
    await saveProfile(profile);
    revalidatePath("/profile");
    return { ok: true, message: "Filters saved. Refresh jobs to apply them." };
  } catch (e) {
    return fail(e);
  }
}

export async function addCompany(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  try {
    const name = String(form.get("name") ?? "").trim();
    const ats = String(form.get("ats") ?? "") as Ats;
    const slug = String(form.get("slug") ?? "").trim().toLowerCase();
    if (!name || !["greenhouse", "lever", "ashby"].includes(ats) || !/^[a-z0-9._-]+$/.test(slug))
      throw new Error("Give a name, pick the board type, and use the board's short name (letters, numbers, dashes).");
    const profile = await getProfile();
    if (profile.companies.some((c) => c.ats === ats && c.slug === slug)) throw new Error("That board is already in your list.");
    profile.companies.push({ name, ats, slug });
    await saveProfile(profile);
    revalidatePath("/profile");
    return { ok: true, message: `${name} added.` };
  } catch (e) {
    return fail(e);
  }
}

export async function removeCompany(ats: Ats, slug: string): Promise<ActionResult> {
  try {
    const profile = await getProfile();
    profile.companies = profile.companies.filter((c) => !(c.ats === ats && c.slug === slug));
    await saveProfile(profile);
    revalidatePath("/profile");
    return { ok: true, message: "Removed." };
  } catch (e) {
    return fail(e);
  }
}
