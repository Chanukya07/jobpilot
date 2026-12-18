# JobPilot

A job search site for many users. Each user uploads a resume; JobPilot searches automatically, has AI read each job description, tailors the resume for strong matches, and prepares an apply kit. The user approves each application and submits it on the company's own form.

## What runs automatically

- **Search:** every day (Vercel Cron) and whenever a user opens Today and their last search is over 6 hours old.
- **Sources:** public job-board APIs of companies on Greenhouse, Lever and Ashby (a shared list plus boards each user adds), Arbeitnow, and optionally Adzuna and Jooble when keys are set. Each source is fetched at most once per 6 hours and shared by all users.
- **Filtering:** by the user's title keywords, locations, remote setting and skip words.
- **AI scoring:** the likeliest fits first (local keyword overlap), with Groq.
- **Tailoring:** a one-page resume (downloadable PDF), cover note and answers for every job at or above the user's score threshold.

## What needs the user

- **Approve and submit.** None of the sources offer an apply API to outside apps, and company forms often have bot checks. The user taps Approve, the company form opens, they upload the PDF, copy the fields from the apply kit and press submit.

## Never used

LinkedIn, Naukri, Indeed and Wellfound are not searched or applied on: their terms ban bots and scraping. Remotive is left out because its API terms bar showing its jobs to collect sign-ups.

## Stack

Next.js 15 (App Router), Vercel Blob (private) for storage, Groq (OpenAI-compatible API), pdf-lib for PDFs, unpdf for reading uploaded resumes.

## Environment variables

See `.env.example`. Required: `SESSION_SECRET`, `GROQ_API_KEY`, `CRON_SECRET`, and a connected Blob store.

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in values
npm run dev
```
