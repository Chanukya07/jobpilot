export type Ats = "greenhouse" | "lever" | "ashby";
export type ManualSource = "linkedin" | "naukri" | "indeed" | "wellfound" | "other";
export type Source = Ats | ManualSource;

export type Status =
  | "new"
  | "saved"
  | "approved"
  | "applied"
  | "interview"
  | "offer"
  | "rejected"
  | "archived";

export const STATUSES: Status[] = [
  "new",
  "saved",
  "approved",
  "applied",
  "interview",
  "offer",
  "rejected",
  "archived",
];

export const BOARD_COLUMNS: Status[] = ["saved", "approved", "applied", "interview", "offer", "rejected"];

export const STATUS_LABEL: Record<Status, string> = {
  new: "New",
  saved: "Saved",
  approved: "Approved",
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
  linkedin: "LinkedIn",
  naukri: "Naukri",
  indeed: "Indeed",
  wellfound: "Wellfound",
  other: "Other",
};

/** Sites whose terms ban bots: the app never fetches from or applies on them. */
export const MANUAL_ONLY: ManualSource[] = ["linkedin", "naukri", "indeed", "wellfound", "other"];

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

export interface Job {
  id: string;
  source: Source;
  company: string;
  title: string;
  location: string;
  url: string;
  applyUrl: string;
  description: string;
  postedAt?: string;
  firstSeenAt: string;
  lastSeenAt: string;
  status: Status;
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

export interface Profile {
  resumeText: string;
  roleKeywords: string[];
  locationKeywords: string[];
  excludeKeywords: string[];
  companies: Company[];
  lastRefresh?: { at: string; added: number; seen: number; errors: string[] };
}
