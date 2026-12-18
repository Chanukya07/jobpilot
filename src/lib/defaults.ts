import type { Company, Profile } from "./types";

/** Company job boards every user's search covers. Public ATS job-board APIs, meant for listing jobs.
 * Each slug was checked against its live API on Dec 18, 2026. */
export const SHARED_COMPANIES: Company[] = [
  { name: "Enterpret", ats: "greenhouse", slug: "enterpret" },
  { name: "Karya", ats: "greenhouse", slug: "karya" },
  { name: "Databricks", ats: "greenhouse", slug: "databricks" },
  { name: "Anthropic", ats: "greenhouse", slug: "anthropic" },
  { name: "Glean", ats: "greenhouse", slug: "gleanwork" },
  { name: "Groww", ats: "greenhouse", slug: "groww" },
  { name: "Rubrik", ats: "greenhouse", slug: "rubrik" },
  { name: "Stripe", ats: "greenhouse", slug: "stripe" },
  { name: "Cloudflare", ats: "greenhouse", slug: "cloudflare" },
  { name: "MongoDB", ats: "greenhouse", slug: "mongodb" },
  { name: "Druva", ats: "greenhouse", slug: "druva" },
  { name: "Drivetrain", ats: "lever", slug: "drivetrain" },
  { name: "Meesho", ats: "lever", slug: "meesho" },
  { name: "CRED", ats: "lever", slug: "cred" },
  { name: "Zeta", ats: "lever", slug: "zeta" },
  { name: "SpotDraft", ats: "ashby", slug: "spotdraft" },
  { name: "OpenAI", ats: "ashby", slug: "openai" },
  { name: "Cohere", ats: "ashby", slug: "cohere" },
  { name: "Sarvam AI", ats: "ashby", slug: "sarvam" },
  { name: "Atlan", ats: "ashby", slug: "atlan" },
  { name: "Perplexity", ats: "ashby", slug: "perplexity" },
  { name: "ElevenLabs", ats: "ashby", slug: "elevenlabs" },
  { name: "LangChain", ats: "ashby", slug: "langchain" },
  { name: "Pinecone", ats: "ashby", slug: "pinecone" },
  { name: "Composio", ats: "ashby", slug: "composio" },
  { name: "Replit", ats: "ashby", slug: "replit" },
];

export const ADZUNA_COUNTRIES = ["in", "us", "gb", "ca", "au", "de", "fr", "nl", "sg", "nz", "za", "at", "be", "br", "ch", "es", "it", "mx", "pl"];

export function defaultProfile(): Profile {
  return {
    resumeText: "",
    contact: { name: "", email: "", phone: "", location: "", linkedin: "", github: "", website: "" },
    searchTerms: ["AI engineer", "machine learning engineer", "data scientist"],
    roleKeywords: [
      "ai",
      "ml",
      "machine learning",
      "llm",
      "genai",
      "generative",
      "applied scientist",
      "data scientist",
      "nlp",
      "deep learning",
      "computer vision",
      "mlops",
      "research engineer",
    ],
    locationKeywords: ["india", "bengaluru", "bangalore", "hyderabad", "pune", "mumbai", "gurugram", "gurgaon", "noida", "delhi", "chennai"],
    allowRemote: true,
    excludeKeywords: ["senior", "sr.", "staff", "principal", "lead", "manager", "director", "head of", "vp", "architect"],
    country: "in",
    tailorThreshold: 70,
    extraCompanies: [],
  };
}
