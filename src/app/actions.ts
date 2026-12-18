"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { makeSessionToken, safeEqual, SESSION_COOKIE, SESSION_MAX_AGE_S } from "@/lib/auth";
import { changePassword, createAccount, deleteAccount, verifyLogin } from "@/lib/accounts";
import { extractContact } from "@/lib/contact";
import { ADZUNA_COUNTRIES } from "@/lib/defaults";
import { aiPass, claimRun, isDue, releaseRun, runForUser, searchForUser } from "@/lib/jobs";
import { llmReady, matchJob, tailorForJob } from "@/lib/llm";
import { checkBoard } from "@/lib/sources";
import { requireUser } from "@/lib/session";
import { getJobs, getProfile, saveProfile, updateJob } from "@/lib/store";
import { STATUSES, type Ats, type Status } from "@/lib/types";

export type ActionResult = { ok: boolean; message: string };

function fail(e: unknown): ActionResult {
  // let Next.js redirects through
  if ((e as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT")) throw e;
  return { ok: false, message: (e as Error)?.message || "Something went wrong." };
}

/* ---------- accounts ---------- */

async function startSession(userId: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("The site is not set up yet: SESSION_SECRET is missing.");
  (await cookies()).set(SESSION_COOKIE, await makeSessionToken(userId, secret), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_S,
  });
}

export async function signup(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  try {
    const code = process.env.SIGNUP_CODE;
    if (code && !(await safeEqual(String(form.get("code") ?? "").trim(), code)))
      throw new Error("That invite code is not right.");
    if (form.get("agree") !== "on") throw new Error("Please agree to how JobPilot uses your data.");
    const account = await createAccount({
      name: String(form.get("name") ?? ""),
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
    });
    await startSession(account.id);
  } catch (e) {
    return fail(e);
  }
  redirect("/profile?welcome=1");
}

export async function login(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  try {
    const account = await verifyLogin(String(form.get("email") ?? ""), String(form.get("password") ?? ""));
    await startSession(account.id);
  } catch (e) {
    return fail(e);
  }
  redirect("/");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}

export async function changePasswordAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser();
    await changePassword(user, String(form.get("current") ?? ""), String(form.get("next") ?? ""));
    await new Promise((r) => setTimeout(r, 5)); // new session must be issued after the cut-off
    await startSession(user.id);
    return { ok: true, message: "Password changed. Other devices are logged out." };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteAccountAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser();
    if (String(form.get("confirm") ?? "").trim().toLowerCase() !== user.email)
      throw new Error("Type your email address to confirm.");
    await deleteAccount(user);
    (await cookies()).delete(SESSION_COOKIE);
  } catch (e) {
    return fail(e);
  }
  redirect("/signup?deleted=1");
}

/* ---------- automatic runs ---------- */

/** Called when a signed-in user opens the site: searches if the last run is old. */
export async function autoRunAction(): Promise<ActionResult & { ran: boolean }> {
  try {
    const user = await requireUser();
    const profile = await getProfile(user.id);
    if (!isDue(profile) || !(await claimRun(user.id))) return { ok: true, ran: false, message: "" };
    let log;
    try {
      log = await runForUser(user.id, { score: 8, tailor: 2, deadline: Date.now() + 200_000 });
    } finally {
      await releaseRun(user.id);
    }
    revalidatePath("/", "layout");
    return { ok: true, ran: true, message: summary(log) };
  } catch (e) {
    return { ...fail(e), ran: false };
  }
}

function summary(l: { found: number; added: number; scored: number; tailored: number; errors: string[] }) {
  const parts = [`${l.found} jobs fit your filters, ${l.added} new.`];
  if (l.scored) parts.push(`AI read ${l.scored}.`);
  if (l.tailored) parts.push(`${l.tailored} tailored resume${l.tailored > 1 ? "s" : ""} ready.`);
  return parts.join(" ");
}

export async function runNowAction(): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const log = await runForUser(user.id, { score: 8, tailor: 2, deadline: Date.now() + 200_000 });
    revalidatePath("/", "layout");
    return { ok: true, message: summary(log) };
  } catch (e) {
    return fail(e);
  }
}

export async function searchOnlyAction(): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const r = await searchForUser(user.id);
    revalidatePath("/", "layout");
    return { ok: true, message: `${r.found} jobs fit your filters, ${r.added} new.` };
  } catch (e) {
    return fail(e);
  }
}

export async function aiMoreAction(): Promise<ActionResult> {
  try {
    const user = await requireUser();
    if (!llmReady()) throw new Error("The AI is not set up yet.");
    const profile = await getProfile(user.id);
    if (!profile.resumeText.trim()) throw new Error("Add your resume on the Profile page first.");
    const r = await aiPass(user.id, profile, { score: 8, tailor: 2, deadline: Date.now() + 200_000 });
    revalidatePath("/", "layout");
    const err = r.errors.length ? ` ${r.errors[0]}` : "";
    return { ok: r.errors.length === 0 || r.scored > 0, message: `AI read ${r.scored} jobs and tailored ${r.tailored}.${err}` };
  } catch (e) {
    return fail(e);
  }
}

/* ---------- one job ---------- */

export async function scoreJobAction(id: string): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const profile = await getProfile(user.id);
    if (!profile.resumeText.trim()) throw new Error("Add your resume on the Profile page first.");
    const job = (await getJobs(user.id))[id];
    if (!job) throw new Error("Job not found");
    const m = await matchJob(profile.resumeText, job);
    await updateJob(user.id, id, (j) => {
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
    const user = await requireUser();
    const profile = await getProfile(user.id);
    if (!profile.resumeText.trim()) throw new Error("Add your resume on the Profile page first.");
    const job = (await getJobs(user.id))[id];
    if (!job) throw new Error("Job not found");
    const [t, m] = await Promise.all([
      tailorForJob(profile.resumeText, job),
      job.match ? Promise.resolve(job.match) : matchJob(profile.resumeText, job),
    ]);
    await updateJob(user.id, id, (j) => {
      j.tailored = t;
      j.match = m;
      if (j.status === "new") j.status = "ready";
    });
    revalidatePath(`/jobs/${encodeURIComponent(id)}`);
    return { ok: true, message: "Tailored resume, cover note and answers are ready." };
  } catch (e) {
    return fail(e);
  }
}

export async function setStatusAction(id: string, status: Status): Promise<ActionResult> {
  try {
    const user = await requireUser();
    if (!STATUSES.includes(status)) throw new Error("Unknown status");
    const now = new Date().toISOString();
    await updateJob(user.id, id, (j) => {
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
    const user = await requireUser();
    await updateJob(user.id, id, (j) => {
      j.notes = notes.slice(0, 4000);
    });
    return { ok: true, message: "Notes saved." };
  } catch (e) {
    return fail(e);
  }
}

/* ---------- profile ---------- */

export async function saveResumeText(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const file = form.get("file");
    let text = String(form.get("resumeText") ?? "");
    if (file instanceof File && file.size > 0) {
      if (file.size > 5_000_000) throw new Error("That file is over 5 MB.");
      const { extractText, getDocumentProxy } = await import("unpdf");
      try {
        const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
        const out = await extractText(pdf, { mergePages: true });
        text = Array.isArray(out.text) ? out.text.join("\n") : out.text;
      } catch {
        throw new Error("That file couldn't be read as a PDF. Upload a text PDF, or paste your resume text instead.");
      }
      if (text.trim().length < 200)
        throw new Error("That PDF has almost no text, so it may be a scanned image. Paste your resume text instead.");
    }
    text = text.trim();
    if (text.length < 200) throw new Error("That resume text looks too short. Paste the full text or upload the PDF.");
    const profile = await getProfile(user.id);
    const hadResume = Boolean(profile.resumeText.trim());
    profile.resumeText = text.slice(0, 20000);
    const found = extractContact(text);
    for (const [k, v] of Object.entries(found)) {
      const key = k as keyof typeof profile.contact;
      if (v && !profile.contact[key]) profile.contact[key] = v;
    }
    if (hadResume) profile.lastRun = undefined; // new resume: search again on next visit
    await saveProfile(user.id, profile);
    revalidatePath("/", "layout");
    return { ok: true, message: "Resume saved. JobPilot will search for you when you open Today." };
  } catch (e) {
    return fail(e);
  }
}

const clean = (v: FormDataEntryValue | null, max = 200) => String(v ?? "").trim().slice(0, max);
const splitList = (v: FormDataEntryValue | null, lower = true) =>
  String(v ?? "")
    .split(/[,\n]/)
    .map((s) => (lower ? s.trim().toLowerCase() : s.trim()))
    .filter(Boolean)
    .slice(0, 40);

export async function saveContact(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const profile = await getProfile(user.id);
    profile.contact = {
      name: clean(form.get("name"), 80),
      email: clean(form.get("email"), 120),
      phone: clean(form.get("phone"), 40),
      location: clean(form.get("location"), 80),
      linkedin: clean(form.get("linkedin")),
      github: clean(form.get("github")),
      website: clean(form.get("website")),
    };
    await saveProfile(user.id, profile);
    revalidatePath("/profile");
    return { ok: true, message: "Contact details saved." };
  } catch (e) {
    return fail(e);
  }
}

export async function savePreferences(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const profile = await getProfile(user.id);
    profile.searchTerms = splitList(form.get("searchTerms"), false).slice(0, 5);
    profile.roleKeywords = splitList(form.get("roleKeywords"));
    profile.locationKeywords = splitList(form.get("locationKeywords"));
    profile.excludeKeywords = splitList(form.get("excludeKeywords"));
    profile.allowRemote = form.get("allowRemote") === "on";
    const country = clean(form.get("country"), 4).toLowerCase();
    profile.country = ADZUNA_COUNTRIES.includes(country) ? country : "in";
    const t = Number(form.get("tailorThreshold"));
    profile.tailorThreshold = Number.isFinite(t) ? Math.max(40, Math.min(95, Math.round(t))) : 70;
    if (!profile.roleKeywords.length) throw new Error("Keep at least one role keyword.");
    if (!profile.searchTerms.length) throw new Error("Keep at least one search phrase.");
    profile.lastRun = undefined; // search again with the new filters
    await saveProfile(user.id, profile);
    revalidatePath("/", "layout");
    return { ok: true, message: "Saved. JobPilot will search again with these settings." };
  } catch (e) {
    return fail(e);
  }
}

export async function addCompany(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const name = clean(form.get("name"), 80);
    const ats = String(form.get("ats") ?? "") as Ats;
    const slug = clean(form.get("slug"), 80).toLowerCase();
    if (!name || !["greenhouse", "lever", "ashby"].includes(ats) || !/^[a-z0-9._-]+$/.test(slug))
      throw new Error("Give a name, pick the board type, and use the board's short name (letters, numbers, dashes).");
    const profile = await getProfile(user.id);
    if (profile.extraCompanies.some((c) => c.ats === ats && c.slug === slug)) throw new Error("That board is already in your list.");
    if (profile.extraCompanies.length >= 30) throw new Error("You can add up to 30 boards.");
    const count = await checkBoard({ name, ats, slug });
    profile.extraCompanies.push({ name, ats, slug });
    profile.lastRun = undefined; // include it on the next visit
    await saveProfile(user.id, profile);
    revalidatePath("/profile");
    return { ok: true, message: `${name} added (${count} open job${count === 1 ? "" : "s"} listed). It joins your next search.` };
  } catch (e) {
    return fail(e);
  }
}

export async function removeCompany(ats: Ats, slug: string): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const profile = await getProfile(user.id);
    profile.extraCompanies = profile.extraCompanies.filter((c) => !(c.ats === ats && c.slug === slug));
    await saveProfile(user.id, profile);
    revalidatePath("/profile");
    return { ok: true, message: "Removed." };
  } catch (e) {
    return fail(e);
  }
}
