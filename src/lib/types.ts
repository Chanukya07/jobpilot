export type Ats = "greenhouse" | "lever" | "ashby";
export type Feed = "arbeitnow" | "adzuna" | "jooble";
export type Source = Ats | Feed;

export type Status = "new" | "ready" | "approved" | "applied" | "interview" | "offer" | "rejected" | "archived";

export const STATUSES: Status[] = ["new", "ready", "approved", "applied", "interview", "offer", "rejected", "archived"];

export const BOARD_COLUMNS: Status[] = ["ready", "approved", "applied", "interview", "offer", "rejected"];

export const STATUS_LABEL: Record<Status, string> = {
  new: "New",
  ready: "Ready to apply",
  approved: "Approved, not sent",
  applied: "Applied",
  interview: "Interview",
  offer: "Offer",
  rejected: "Rejected",
  archived: "Archived",
};

export const SOURCE_LABEL: Record<Source, string> = {
  greenhouse: "Greenhouse",
  lever: "Lever",
  ashby: "Ashby",
  arbeitnow: "Arbeitnow",
  adzuna: "Adzuna",
  jooble: "Jooble",
};

export interface Match {
  score: number; // 0-100
  verdict: string;
  reasons: string[];
  missing: string[];
  keywords: string[];
  scoredAt: string;
}

export interface ResumeSection {
  title: string;
  org?: string;
  location?: string;
  dates?: string;
  meta?: string;
  bullets: string[];
}

export interface TailoredResume {
  name: string;
  headline: string;
  contact: string;
  summary: string;
  skills: { group: string; items: string[] }[];
  experience: ResumeSection[];
  projects: ResumeSection[];
  education: ResumeSection[];
  extras: string[];
}

export interface Tailored {
  resume: TailoredResume;
  coverNote: string;
  answers: { question: string; answer: string }[];
  changes: string[];
  tailoredAt: string;
}

/** A job as fetched from a source, shared by all users. */
export interface RawJob {
  id: string;
  source: Source;
  company: string;
  title: string;
  location: string;
  remote?: boolean;
  url: string;
  applyUrl: string;
  description: string;
  /** True when the source only gives a short snippet, not the full description. */
  snippet?: boolean;
  postedAt?: string;
}

export interface Job extends RawJob {
  firstSeenAt: string;
  lastSeenAt: string;
  status: Status;
  prefit?: number; // local keyword overlap 0-100, used to pick what the AI reads first
  match?: Match;
  tailored?: Tailored;
  notes?: string;
  approvedAt?: string;
  appliedAt?: string;
  updatedAt: string;
}

export interface Company {
  name: string;
  ats: Ats;
  slug: string;
}

export interface Contact {
  name: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  github: string;
  website: string;
}

export interface RunLog {
  at: string;
  found: number;
  added: number;
  scored: number;
  tailored: number;
  errors: string[];
}

export interface Profile {
  resumeText: string;
  contact: Contact;
  /** Phrases sent to search APIs, e.g. "machine learning engineer". */
  searchTerms: string[];
  /** A job title must contain one of these words. */
  roleKeywords: string[];
  /** Location must contain one of these, unless the job is remote and remote is allowed. */
  locationKeywords: string[];
  allowRemote: boolean;
  excludeKeywords: string[];
  /** Adzuna country code, e.g. "in". */
  country: string;
  /** Auto-tailor jobs scoring at least this. */
  tailorThreshold: number;
  /** Company boards this user added on top of the shared list. */
  extraCompanies: Company[];
  lastRun?: RunLog;
}

export interface Account {
  id: string;
  email: string;
  name: string;
  salt: string;
  hash: string;
  createdAt: string;
  failedLogins?: number;
  lockedUntil?: string;
  /** Sessions issued before this time (ms) are invalid, set on password change. */
  sessionsAfter?: number;
}
