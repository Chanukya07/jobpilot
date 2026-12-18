import "server-only";
import { SHARED_COMPANIES } from "./defaults";
import { readJson, writeJson, listNames, removeJson } from "./store";
import { htmlToText } from "./text";
import { sha256 } from "./auth";
import type { Company, Profile, RawJob } from "./types";

const UA = { "User-Agent": "JobPilot/1.0 (job search for its users)", Accept: "application/json" };
const DESC_MAX = 8000;

async function getJson(url: string, init?: RequestInit) {
  const res = await fetch(url, {
    ...init,
    headers: { ...UA, ...(init?.headers ?? {}) },
    signal: AbortSignal.timeout(20000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const uniq = (a: string[]) => a.filter(Boolean).filter((v, i) => a.indexOf(v) === i);
const isRemote = (s: string) => /\bremote\b/i.test(s);

/* eslint-disable @typescript-eslint/no-explicit-any */

/* ---------- company boards: Greenhouse, Lever, Ashby public job-board APIs ---------- */

async function greenhouse(c: Company): Promise<RawJob[]> {
  const data = await getJson(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(c.slug)}/jobs?content=true`);
  return (data.jobs ?? []).map((j: any) => {
    const location = j.location?.name ?? "";
    return {
      id: `greenhouse:${c.slug}:${j.id}`,
      source: "greenhouse",
      company: c.name,
      title: String(j.title ?? "").trim(),
      location,
      remote: isRemote(location),
      url: j.absolute_url,
      applyUrl: j.absolute_url,
      description: htmlToText(j.content ?? "").slice(0, DESC_MAX),
      postedAt: j.first_published ?? j.updated_at,
    };
  });
}

async function lever(c: Company): Promise<RawJob[]> {
  const data = await getJson(`https://api.lever.co/v0/postings/${encodeURIComponent(c.slug)}?mode=json`);
  return (Array.isArray(data) ? data : []).map((j: any) => {
    const lists = (j.lists ?? []).map((l: any) => `${l.text}\n${htmlToText(l.content ?? "")}`).join("\n\n");
    const location = uniq([j.categories?.location, ...(j.categories?.allLocations ?? [])]).join(" / ");
    return {
      id: `lever:${c.slug}:${j.id}`,
      source: "lever",
      company: c.name,
      title: String(j.text ?? "").trim(),
      location,
      remote: j.workplaceType === "remote" || isRemote(location),
      url: j.hostedUrl,
      applyUrl: j.applyUrl ?? j.hostedUrl,
      description: [j.descriptionPlain ?? htmlToText(j.description ?? ""), lists, j.additionalPlain ?? ""]
        .filter(Boolean)
        .join("\n\n")
        .trim()
        .slice(0, DESC_MAX),
      postedAt: j.createdAt ? new Date(j.createdAt).toISOString() : undefined,
    };
  });
}

async function ashby(c: Company): Promise<RawJob[]> {
  const data = await getJson(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(c.slug)}`);
  return (data.jobs ?? [])
    .filter((j: any) => j.isListed !== false)
    .map((j: any) => {
      const location = uniq([j.location, ...(j.secondaryLocations ?? []).map((s: any) => s.location)]).join(" / ");
      return {
        id: `ashby:${c.slug}:${j.id}`,
        source: "ashby",
        company: c.name,
        title: String(j.title ?? "").trim(),
        location,
        remote: Boolean(j.isRemote) || isRemote(location),
        url: j.jobUrl,
        applyUrl: j.applyUrl ?? j.jobUrl,
        description: (j.descriptionPlain ?? htmlToText(j.descriptionHtml ?? "")).slice(0, DESC_MAX),
        postedAt: j.publishedAt,
      };
    });
}

const BOARD_FETCHERS = { greenhouse, lever, ashby } as const;

/** Check a company board exists before a user adds it. Returns how many jobs it lists. */
export async function checkBoard(c: Company) {
  try {
    return (await BOARD_FETCHERS[c.ats](c)).length;
  } catch (e) {
    const msg = (e as Error).message;
    if (/HTTP 404/.test(msg)) throw new Error(`No ${c.ats} board called "${c.slug}". Check the short name in the company's careers page address.`);
    throw new Error(`Couldn't reach that board just now (${msg}). Try again in a minute.`);
  }
}

/* ---------- job feeds ---------- */

/** Arbeitnow: free public job board API, no key. Mostly Europe and remote roles. */
async function arbeitnow(): Promise<RawJob[]> {
  const pages = await Promise.all([1, 2, 3].map((p) => getJson(`https://www.arbeitnow.com/api/job-board-api?page=${p}`).catch(() => null)));
  return pages
    .flatMap((d) => d?.data ?? [])
    .map((j: any) => ({
      id: `arbeitnow:${j.slug}`,
      source: "arbeitnow" as const,
      company: String(j.company_name ?? ""),
      title: String(j.title ?? "").trim(),
      location: String(j.location ?? ""),
      remote: Boolean(j.remote),
      url: j.url,
      applyUrl: j.url,
      description: htmlToText(j.description ?? "").slice(0, DESC_MAX),
      postedAt: j.created_at ? new Date(j.created_at * 1000).toISOString() : undefined,
    }));
}

export const adzunaReady = () => Boolean(process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY);
export const joobleReady = () => Boolean(process.env.JOOBLE_API_KEY);
/** A Jooble key covers one country's site. */
export const joobleCountry = () => (process.env.JOOBLE_COUNTRY || "in").toLowerCase();

/** Adzuna search API (needs a free key). Gives a short snippet of each description, not the full text. */
async function adzuna(country: string, what: string): Promise<RawJob[]> {
  const qs = new URLSearchParams({
    app_id: process.env.ADZUNA_APP_ID!,
    app_key: process.env.ADZUNA_APP_KEY!,
    results_per_page: "50",
    what,
    max_days_old: "21",
    sort_by: "date",
  });
  const data = await getJson(`https://api.adzuna.com/v1/api/jobs/${country}/search/1?${qs}`);
  return (data.results ?? []).map((j: any) => ({
    id: `adzuna:${j.id}`,
    source: "adzuna" as const,
    company: String(j.company?.display_name ?? ""),
    title: htmlToText(String(j.title ?? "")),
    location: String(j.location?.display_name ?? ""),
    remote: isRemote(`${j.title} ${j.location?.display_name} ${j.description}`),
    url: j.redirect_url,
    applyUrl: j.redirect_url,
    description: htmlToText(String(j.description ?? "")),
    snippet: true,
    postedAt: j.created,
  }));
}

/** Jooble REST API (needs a free key per country). Also gives snippets. */
async function jooble(what: string, location: string): Promise<RawJob[]> {
  const data = await getJson(`https://jooble.org/api/${encodeURIComponent(process.env.JOOBLE_API_KEY!)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ keywords: what, location, page: 1, ResultOnPage: 50 }),
  });
  return (data.jobs ?? []).map((j: any) => ({
    id: `jooble:${j.id}`,
    source: "jooble" as const,
    company: String(j.company ?? ""),
    title: htmlToText(String(j.title ?? "")),
    location: String(j.location ?? ""),
    remote: isRemote(`${j.title} ${j.location} ${j.type}`),
    url: j.link,
    applyUrl: j.link,
    description: htmlToText(String(j.snippet ?? "")),
    snippet: true,
    postedAt: j.updated,
  }));
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/* ---------- shared cache: each source is fetched once per window for all users ---------- */

const TTL_MS = 6 * 60 * 60 * 1000;

async function cached(key: string, load: () => Promise<RawJob[]>): Promise<RawJob[]> {
  const name = `cache/${await sha256(key)}.json`;
  const hit = await readJson<{ at: string; jobs: RawJob[] } | null>(name, null).catch(() => null);
  if (hit && Date.now() - new Date(hit.at).getTime() < TTL_MS) return hit.jobs;
  try {
    const jobs = (await load()).filter((j) => j.title && j.url);
    await writeJson(name, { at: new Date().toISOString(), jobs }).catch(() => undefined);
    return jobs;
  } catch (e) {
    if (hit) return hit.jobs; // serve stale data if the source is down
    throw e;
  }
}

/** Drop cache files older than two days. */
export async function pruneCache() {
  const names = await listNames("cache/");
  const old: string[] = [];
  for (const n of names) {
    const c = await readJson<{ at: string } | null>(n, null).catch(() => null);
    if (!c || Date.now() - new Date(c.at).getTime() > 2 * 86400000) old.push(n);
  }
  await removeJson(old);
  return old.length;
}

/* ---------- filtering ---------- */

function hasWord(text: string, kw: string) {
  const k = kw.trim().toLowerCase();
  if (!k) return false;
  const esc = k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${esc}($|[^a-z0-9])`, "i").test(text);
}

export function fitsFilters(job: RawJob, p: Profile) {
  const title = job.title.toLowerCase();
  if (p.excludeKeywords.some((k) => hasWord(title, k))) return false;
  if (!p.roleKeywords.some((k) => hasWord(title, k))) return false;
  if (job.remote && p.allowRemote) return true;
  if (!p.locationKeywords.length) return true;
  const loc = job.location.toLowerCase();
  if (!loc) return p.allowRemote; // unknown location: keep only if remote is fine
  return p.locationKeywords.some((k) => loc.includes(k.toLowerCase()));
}

/* ---------- search for one user ---------- */

export async function searchFor(p: Profile) {
  const errors: string[] = [];
  const tasks: Promise<RawJob[]>[] = [];
  const run = (label: string, key: string, load: () => Promise<RawJob[]>) =>
    tasks.push(
      cached(key, load).catch((e) => {
        errors.push(`${label}: ${(e as Error).message}`);
        return [];
      }),
    );

  const companies = [...SHARED_COMPANIES];
  for (const c of p.extraCompanies) if (!companies.some((s) => s.ats === c.ats && s.slug === c.slug)) companies.push(c);
  for (const c of companies) run(`${c.name} (${c.ats}/${c.slug})`, `${c.ats}:${c.slug}`, () => BOARD_FETCHERS[c.ats](c));

  run("Arbeitnow", "arbeitnow", arbeitnow);

  const terms = p.searchTerms.slice(0, 3);
  if (adzunaReady())
    for (const t of terms) run(`Adzuna "${t}"`, `adzuna:${p.country}:${t.toLowerCase()}`, () => adzuna(p.country, t));
  if (joobleReady() && p.country === joobleCountry()) {
    const where = p.contact.location || (p.locationKeywords[0] ?? "");
    for (const t of terms.slice(0, 2))
      run(`Jooble "${t}"`, `jooble:${joobleCountry()}:${t.toLowerCase()}:${where.toLowerCase()}`, () => jooble(t, where));
  }

  const all = (await Promise.all(tasks)).flat();
  const seen = new Set<string>();
  const fits = all.filter((j) => {
    if (seen.has(j.id) || !fitsFilters(j, p)) return false;
    seen.add(j.id);
    return true;
  });
  return { jobs: fits, total: all.length, errors };
}
