import "server-only";
import type { Company, Profile } from "./types";
import { htmlToText } from "./text";

export interface RawJob {
  id: string;
  source: Company["ats"];
  company: string;
  title: string;
  location: string;
  url: string;
  applyUrl: string;
  description: string;
  postedAt?: string;
}

const UA = { "User-Agent": "jobpilot-personal/1.0", Accept: "application/json" };

async function getJson(url: string) {
  const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000), cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/* eslint-disable @typescript-eslint/no-explicit-any */
async function greenhouse(c: Company): Promise<RawJob[]> {
  const data = await getJson(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(c.slug)}/jobs?content=true`);
  return (data.jobs ?? []).map((j: any) => ({
    id: `greenhouse:${c.slug}:${j.id}`,
    source: "greenhouse",
    company: c.name,
    title: String(j.title ?? "").trim(),
    location: j.location?.name ?? "",
    url: j.absolute_url,
    applyUrl: j.absolute_url,
    description: htmlToText(j.content ?? ""),
    postedAt: j.first_published ?? j.updated_at,
  }));
}

async function lever(c: Company): Promise<RawJob[]> {
  const data = await getJson(`https://api.lever.co/v0/postings/${encodeURIComponent(c.slug)}?mode=json`);
  return (Array.isArray(data) ? data : []).map((j: any) => {
    const lists = (j.lists ?? [])
      .map((l: any) => `${l.text}\n${htmlToText(l.content ?? "")}`)
      .join("\n\n");
    const loc = [j.categories?.location, ...(j.categories?.allLocations ?? []), j.workplaceType]
      .filter(Boolean)
      .filter((v: string, i: number, a: string[]) => a.indexOf(v) === i)
      .join(" / ");
    return {
      id: `lever:${c.slug}:${j.id}`,
      source: "lever",
      company: c.name,
      title: String(j.text ?? "").trim(),
      location: loc,
      url: j.hostedUrl,
      applyUrl: j.applyUrl ?? j.hostedUrl,
      description: [j.descriptionPlain ?? htmlToText(j.description ?? ""), lists, j.additionalPlain ?? ""]
        .filter(Boolean)
        .join("\n\n")
        .trim(),
      postedAt: j.createdAt ? new Date(j.createdAt).toISOString() : undefined,
    };
  });
}

async function ashby(c: Company): Promise<RawJob[]> {
  const data = await getJson(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(c.slug)}`);
  return (data.jobs ?? [])
    .filter((j: any) => j.isListed !== false)
    .map((j: any) => {
      const locs = [j.location, ...(j.secondaryLocations ?? []).map((s: any) => s.location), j.isRemote ? "Remote" : ""]
        .filter(Boolean)
        .filter((v: string, i: number, a: string[]) => a.indexOf(v) === i)
        .join(" / ");
      return {
        id: `ashby:${c.slug}:${j.id}`,
        source: "ashby",
        company: c.name,
        title: String(j.title ?? "").trim(),
        location: locs,
        url: j.jobUrl,
        applyUrl: j.applyUrl ?? j.jobUrl,
        description: j.descriptionPlain ?? htmlToText(j.descriptionHtml ?? ""),
        postedAt: j.publishedAt,
      };
    });
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const FETCHERS = { greenhouse, lever, ashby } as const;

function hasWord(text: string, kw: string) {
  const k = kw.trim().toLowerCase();
  if (!k) return false;
  const esc = k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // short keywords like "ai"/"ml" must match as whole words
  return new RegExp(`(^|[^a-z0-9])${esc}($|[^a-z0-9])`, "i").test(text);
}

export function fitsFilters(job: Pick<RawJob, "title" | "location">, p: Profile) {
  const title = job.title.toLowerCase();
  if (p.excludeKeywords.some((k) => hasWord(title, k))) return false;
  if (!p.roleKeywords.some((k) => hasWord(title, k))) return false;
  if (p.locationKeywords.length && job.location) {
    const loc = job.location.toLowerCase();
    if (!p.locationKeywords.some((k) => loc.includes(k.toLowerCase()))) return false;
  }
  return true;
}

export async function fetchAll(p: Profile) {
  const errors: string[] = [];
  const results = await Promise.all(
    p.companies.map(async (c) => {
      try {
        return await FETCHERS[c.ats](c);
      } catch (e) {
        errors.push(`${c.name} (${c.ats}/${c.slug}): ${(e as Error).message}`);
        return [];
      }
    }),
  );
  const all = results.flat().filter((j) => j.title && j.url);
  return { jobs: all.filter((j) => fitsFilters(j, p)), total: all.length, errors };
}
