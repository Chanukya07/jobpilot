import "server-only";
import OpenAI from "openai";
import type { Job, Match, Tailored, TailoredResume } from "./types";
import { clip } from "./text";

export function llmReady() {
  return Boolean(process.env.GROQ_API_KEY);
}

function client() {
  if (!process.env.GROQ_API_KEY) throw new Error("Add GROQ_API_KEY in your Vercel project settings, then redeploy.");
  return new OpenAI({ apiKey: process.env.GROQ_API_KEY, baseURL: "https://api.groq.com/openai/v1" });
}

const MODEL = () => process.env.GROQ_MODEL || "llama-3.3-70b-versatile";

async function json<T>(system: string, user: string, temperature = 0.2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await client().chat.completions.create({
        model: MODEL(),
        temperature,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      });
      const text = res.choices[0]?.message?.content ?? "{}";
      return JSON.parse(text) as T;
    } catch (e) {
      lastErr = e;
      const status = (e as { status?: number }).status;
      if (status && status !== 429 && status < 500) break;
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("The AI request failed.");
}

function jobBlock(job: Job) {
  return `COMPANY: ${job.company}\nTITLE: ${job.title}\nLOCATION: ${job.location || "not stated"}\n\nDESCRIPTION:\n${clip(job.description, 9000)}`;
}

const asList = (v: unknown) => (Array.isArray(v) ? v.map(String).filter(Boolean) : []);

export async function matchJob(resume: string, job: Job): Promise<Match> {
  const out = await json<Record<string, unknown>>(
    `You are a strict technical recruiter screening for an entry-level candidate.
Compare the candidate's resume with the job. Judge real fit: required skills, years of experience asked for, seniority, location and work authorization hints.
Be honest: if the job wants 3+ years, the score must be low for a fresher.
Return JSON: {"score": integer 0-100, "verdict": one short sentence, "reasons": up to 3 short strings on why it fits, "missing": up to 4 short strings on gaps or requirements the resume does not show, "keywords": up to 8 important keywords from the job}.`,
    `RESUME:\n${clip(resume, 8000)}\n\nJOB:\n${jobBlock(job)}`,
  );
  const score = Math.max(0, Math.min(100, Math.round(Number(out.score) || 0)));
  return {
    score,
    verdict: String(out.verdict ?? ""),
    reasons: asList(out.reasons).slice(0, 3),
    missing: asList(out.missing).slice(0, 4),
    keywords: asList(out.keywords).slice(0, 8),
    scoredAt: new Date().toISOString(),
  };
}

function section(v: unknown) {
  return (Array.isArray(v) ? v : []).map((s: Record<string, unknown>) => ({
    title: String(s?.title ?? ""),
    org: s?.org ? String(s.org) : undefined,
    location: s?.location ? String(s.location) : undefined,
    dates: s?.dates ? String(s.dates) : undefined,
    meta: s?.meta ? String(s.meta) : undefined,
    bullets: asList(s?.bullets),
  }));
}

export async function tailorForJob(resume: string, job: Job): Promise<Tailored> {
  const out = await json<Record<string, unknown>>(
    `You tailor a candidate's resume to one job.
HARD RULES:
- Use ONLY facts in the resume. Never invent employers, dates, degrees, metrics, tools or links. You may reorder, trim, merge and reword.
- Lead with the experience, projects and skills most relevant to the job. Mirror the job's wording where the resume truly supports it.
- Keep it to one page: summary under 60 words, at most 4 bullets per role or project, drop weak or unrelated items.
- Keep contact details exactly as in the resume.
Return JSON:
{"resume": {"name": str, "headline": str, "contact": str, "summary": str,
  "skills": [{"group": str, "items": [str]}],
  "experience": [{"title": str, "org": str, "location": str, "dates": str, "bullets": [str]}],
  "projects": [{"title": str, "meta": "tech stack and links text", "bullets": [str]}],
  "education": [{"title": str, "org": str, "location": str, "dates": str, "bullets": [str]}],
  "extras": [str]},
 "coverNote": "a 120-170 word note in first person, plain and specific to this company and role, no cliches, no placeholders",
 "answers": [{"question": str, "answer": str}] for 3 common application questions for this role (for example why this company, a relevant project, notice period or availability if the resume says), each answer under 90 words and only from resume facts,
 "changes": up to 4 short strings saying what you changed and why}`,
    `RESUME:\n${clip(resume, 9000)}\n\nJOB:\n${jobBlock(job)}`,
    0.3,
  );
  const r = (out.resume ?? {}) as Record<string, unknown>;
  const resumeOut: TailoredResume = {
    name: String(r.name ?? ""),
    headline: String(r.headline ?? ""),
    contact: String(r.contact ?? ""),
    summary: String(r.summary ?? ""),
    skills: (Array.isArray(r.skills) ? r.skills : []).map((g: Record<string, unknown>) => ({
      group: String(g?.group ?? ""),
      items: asList(g?.items),
    })),
    experience: section(r.experience),
    projects: section(r.projects),
    education: section(r.education),
    extras: asList(r.extras),
  };
  return {
    resume: resumeOut,
    coverNote: String(out.coverNote ?? ""),
    answers: (Array.isArray(out.answers) ? out.answers : [])
      .map((a: Record<string, unknown>) => ({ question: String(a?.question ?? ""), answer: String(a?.answer ?? "") }))
      .filter((a) => a.question && a.answer),
    changes: asList(out.changes).slice(0, 4),
    tailoredAt: new Date().toISOString(),
  };
}
