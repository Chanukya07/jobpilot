# JobPilot

A private, single-user job hunt platform: **search → AI match → tailored resume → apply (with your OK)**.

## What it does

- **Search.** Every morning it pulls new roles from the public job boards of the companies you list (Greenhouse, Lever, Ashby) and keeps the ones that fit your title, location and seniority filters.
- **AI match.** Scores each job 0–100 against your resume, with why it fits and what's missing.
- **Tailor.** Builds a one-page resume for that job from your real resume only, plus a cover note and answers to common form questions. Save the resume as a PDF from the print page.
- **Apply.** You approve each application. JobPilot opens the company's form; you upload the files and press submit yourself.
- **Track.** A board from saved to offer, with notes.

### Sites it never automates

LinkedIn, Naukri and Indeed ban bots in their terms, and Wellfound limits automated use, so JobPilot never fetches from or applies on them. Paste a job from those sites on **Paste a job**: it scores and tailors as usual, and you apply on the site.

## Stack

Next.js (App Router) on Vercel · Vercel Blob (private) for storage · Groq (OpenAI-compatible API) for the AI · daily Vercel Cron.

## Environment variables

| Name | Who sets it | What for |
| --- | --- | --- |
| `APP_PASSWORD` | you | Password for the login page |
| `GROQ_API_KEY` | you | AI matching and tailoring (free key at console.groq.com) |
| `GROQ_MODEL` | optional | Defaults to `llama-3.3-70b-versatile` |
| `BLOB_READ_WRITE_TOKEN` | Vercel, when the Blob store is connected | Storage |
| `CRON_SECRET` | set on the project | Protects the daily refresh endpoint |

After changing variables in Vercel, redeploy.

## Run locally

```bash
npm install
vercel env pull .env.local   # or create it with the variables above
npm run dev
```
