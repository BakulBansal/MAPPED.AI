# OutreachIQ

**AI-Powered Startup Outreach Platform**

OutreachIQ helps students and job seekers turn startup research into thoughtful founder outreach. Build a profile, find Indian startups that fit your interests and experience, understand why they match, and prepare a personalized email draft—all in one local-first workspace.

> **Implementation note:** “AI-Powered” describes the product direction. Matching and email generation are deterministic, rule-based features. The optional company and founder enrichment workspace uses official Hunter and Clay APIs from a separate FastAPI backend.

## Overview

Finding relevant early-stage companies and writing a specific, credible introduction takes research and effort. OutreachIQ brings a small curated-style startup directory, profile-based matching, editable email drafts, and an outreach tracker into one responsive dashboard.

The app is aimed at students and job seekers exploring Indian startups. Its original startup directory and outreach tracker remain local-first; the separate enrichment workspace stores provider-discovered companies, founders, leads, and verification results in PostgreSQL.

## Key Features

- **User profile management:** Create and edit your name, role, company, work email, LinkedIn URL, outreach goal, education, university, technical skills, interests, experience, projects, and preferred locations.
- **Resume upload and text extraction:** Select PDF or TXT resumes up to 5 MB. TXT reading and PDF.js text extraction happen in the browser. Review and edit extracted text; the original file is not uploaded or retained. Scanned PDFs do not receive OCR.
- **Indian startup discovery:** Browse 20 records with startup details, relevant skills, and a short “why work here” note.
- **Search and filters:** Search startup names, websites, industries, locations, founders, descriptions, skills, and work-interest summaries. Filter by industry, city, and company stage.
- **Explainable profile-to-startup matching:** Rank startups locally using profile skills, interests, projects, experience/resume text, and preferred locations. See the score breakdown and matching evidence.
- **Match percentage and relevance explanations:** Each result shows a percentage, common technical skills, relevant project and experience excerpts, reasons for the match, and a suggested reason to contact the founder.
- **Personalized cold email generation:** Generate a short, deterministic email draft using the saved profile, startup information, and matching evidence. The subject and body are counted together against a 120-word limit. No email is sent.
- **Email editing and draft management:** Edit the generated subject and body, regenerate from the available rule-based variants, copy the draft, and save it to the tracker.
- **Outreach tracking:** Track one record per startup, update its status and follow-up date, search and filter the list, and review dashboard counts and recent activity. “Test Sent” and other statuses are user-managed labels, not email actions.
- **Company and founder enrichment:** Search by company name, domain, website, industry, country, or founder name; industry/country filters can discover companies without a name. Jobs process up to 100 discovered companies; use Hunter for company discovery, professional domain search, email finding, and verification; optionally enrich through a Clay routine.
- **Lead management:** Review saved professional leads, filter by verification state, view source attribution and confidence, upload a CSV batch, and export filtered results as CSV.
- **Explicit mock mode:** Exercise the enrichment UI without provider credits. Mock email addresses use the reserved `.invalid` domain and are always labelled `mocked`, never verified.

## Product Workflow

1. **Create your profile.** Add background details, skills, interests, experience, projects, and preferred locations. Upload a PDF or TXT resume if you want to extract and edit its text.
2. **Discover startups.** Browse the seeded directory, search it, and apply industry, location, or stage filters.
3. **Analyze matching scores.** Compare each startup’s score and evidence with the profile fields used by the local matching algorithm.
4. **Explore startup profiles.** Review the company description, location, stage, founder details, skills, work-interest summary, website, and any listed public founder-profile link.
5. **Generate a personalized email.** Choose a startup and generate a draft when the profile contains a name and a relevant work overlap.
6. **Review and edit emails.** Update the subject and body, check the combined 120-word counter, copy the text, and save it as a draft.
7. **Track outreach.** Add a startup to the tracker, then manually update its status and follow-up date. Saved records update the dashboard statistics.
8. **Enrich professional contacts (optional).** Open Lead enrichment, add companies or import a CSV, run the async job, inspect provider confidence and email verification, and export the filtered leads.

## Tech Stack

- **Framework and routing:** Next.js 16 App Router
- **Language:** TypeScript 6, with strict type checking enabled
- **UI:** React 19, custom responsive CSS, and Tailwind CSS 4 imported through PostCSS
- **Icons:** Lucide React
- **Resume parsing:** `pdfjs-dist` for client-side PDF text extraction; browser `File` APIs for TXT files
- **Data and persistence:** Bundled JSON startup seed data and browser `localStorage`
- **Enrichment backend:** FastAPI, async SQLAlchemy, PostgreSQL, Hunter.io API v2, and Clay Public API routines
- **Linting:** ESLint 9 with `eslint-config-next`
- **Package manager:** npm, using the checked-in `package-lock.json`

The visual design is primarily implemented in `src/app/globals.css`; Tailwind is configured in the project, but the UI mainly uses custom CSS classes.

## Architecture

The existing profile, startup directory, matching, email generator, and outreach tracker are local browser features. The enrichment workspace is a separate FastAPI service with a PostgreSQL-backed job queue and provider cache. Its API requires a server-configured workspace bearer token; provider keys are never sent to the browser. The current token is a single-workspace shared credential, not multi-tenant user accounts.

```mermaid
flowchart TD
    Browser["Browser UI<br/>Next.js App Router + React"]
    Pages["Dashboard · Profile · Discover<br/>Startup Profile · Generator · Tracker"]
    Enrichment["Lead enrichment dashboard<br/>CSV import, search, filters, export"]
    API["FastAPI API<br/>workspace bearer token"]
    Jobs["PostgreSQL job worker<br/>companies · founders · leads · verification"]
    Hunter["Hunter API v2<br/>discover · domain search · finder · verifier"]
    Clay["Clay Public API<br/>routines · optional signed webhook"]
    Seed["src/data/startups.json<br/>20 bundled startup records"]
    Match["Local matching engine<br/>Weighted, deterministic scores"]
    Email["Local email generator<br/>Rule-based templates"]
    Resume["PDF.js / browser File APIs<br/>TXT and PDF text extraction"]
    Storage[("Browser localStorage<br/>Profile and outreach records")]

    Browser --> Pages
    Browser --> Enrichment
    Enrichment --> API
    API --> Jobs
    Jobs --> Hunter
    Jobs --> Clay
    Pages --> Seed
    Pages --> Match
    Pages --> Email
    Pages --> Resume
    Pages <--> Storage
    Seed --> Match
    Match --> Email
```

Profile and outreach updates use browser storage events and app-specific events to refresh views in the same tab and across tabs. The app displays an error when browser storage is unavailable. The enrichment UI keeps the shared API access token in session storage; Hunter and Clay credentials remain server-side.

The backend runs one Postgres-locked job at a time per worker and paces provider requests per process. For multi-replica deployments, replace the in-process pacing with a shared rate limiter and use database migrations/managed deployment operations appropriate to the environment.

## Matching Algorithm

`src/lib/matching.ts` computes a reproducible score from five categories. The category points are added and clamped to 0–100. Scores are calculated in the browser; this is not machine learning or an AI inference.

| Category | Weight | Scoring method |
| --- | ---: | --- |
| Skills overlap | 40% | Number of shared unique skills divided by the number of unique skills in the union of the profile and startup skill lists, multiplied by 40. |
| Industry interest | 20% | Awards all 20 points if at least one profile interest matches the startup’s industry or a tag. |
| Project relevance | 20% | Matched startup industry, tags, or relevant-skill phrases in the project text, divided by the number of unique startup relevance terms, multiplied by 20. |
| Experience relevance | 10% | The same phrase-overlap calculation against experience text and extracted resume text, weighted by 10. |
| Location preference | 10% | Awards all 10 points when a preferred city matches the startup’s listed city. |

Text matching normalizes case, punctuation, and diacritics before comparing phrases. Category overlap points are rounded to whole numbers. Results with equal scores are ordered by startup ID. With an empty profile, scores are zero. The “why this matches” details report the specific matching evidence; adding profile information can change scores immediately.

## Email Personalization

The generator is implemented in `src/lib/email.ts`; it does not call an AI model. It uses a small set of deterministic wording variants and profile/startup data:

- The user’s name and, when provided, role and company form the introduction and sign-off.
- The selected startup’s name, industry, and listed founder name are used for the subject, greeting, and startup-specific context.
- Matching skills, project phrases, or experience phrases form the relevant-work connection.
- Profile interests and location preferences can contribute to match explanations, but an email requires a relevant skill, project, or experience overlap; an interest or location match alone is not enough.
- The generated subject and body together must be 120 words or fewer to copy or save. The user can edit the draft and is responsible for reviewing its accuracy.

The email is saved locally as a draft. OutreachIQ has no send button, SMTP setup, or Gmail integration. The separate enrichment workspace can perform provider lookups, but does not send email.

## Startup Database

The directory is bundled in `src/data/startups.json`. It currently contains 20 records with fields for startup ID and name, website, industry, description, location, stage, founder name and role, optional founder-profile URL and status, founder-contact status, relevant skills, work-interest summary, funding, team size, founding year, tags, and display metadata.

These are **sample seed records**, not a live or routinely refreshed database. The application does not include source citations, a data ingestion pipeline, or a verification workflow, so company and founder details—including funding, stage, headcount, role, and profile links—may be incomplete, outdated, or inaccurate. Treat them as leads to independently verify before relying on them. Founder email fields are empty in the seed; the app does not claim to verify founder contact information.

## Installation and Setup

### Requirements

- Node.js **20.9 or later** (as required by the installed Next.js version)
- npm
- A modern browser with JavaScript and `localStorage` enabled
- Python 3.11+ and PostgreSQL for the optional enrichment backend

### Clone and install

```bash
git clone https://github.com/BakulBansal/MAPPED.AI.git
cd MAPPED.AI
npm ci
```

### Start the enrichment backend (optional)

The original local-first app still runs without the backend. Enrichment requires Python 3.11+, a running PostgreSQL database, and a backend environment file:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
cp backend/.env.example backend/.env
```

Set `DATABASE_URL` to your local PostgreSQL instance and replace `APP_API_TOKEN` with a random value of at least 32 characters. Keep `backend/.env` private. `MOCK_MODE=true` is enabled in the example for no-credit testing; for real Hunter lookups, set `MOCK_MODE=false` and configure `HUNTER_API_KEY`. Clay is optional; configure `CLAY_API_KEY` and `CLAY_ROUTINE_ID` only when you have a Clay routine. The backend loads `backend/.env` (or a root `.env`) automatically.

The Clay routine must accept the supplied company fields and return founder data in `founder_name`/`founder_title`, `founders` (a list of `{name, title}` objects), and/or professional email data in `email` or `emails`. Emails returned by Clay are still sent through Hunter verification before being labelled valid. Clay routines run asynchronously and are polled; Clay webhook notifications are verified when configured and polling remains the fallback.

The implementation follows [Hunter API v2](https://hunter.io/api-documentation/v2) and its [OpenAPI schema](https://hunter.io/openapi.json), plus Clay’s [Public API quickstart](https://developers.clay.com/quickstart.md), [Routines API](https://developers.clay.com/routines/api.md), [authentication](https://developers.clay.com/public-api/authentication.md), and [webhook verification](https://developers.clay.com/public-api/webhooks.md).

```bash
uvicorn backend.main:app --reload
```

The API listens on `http://localhost:8000`. Configure `FRONTEND_ORIGIN` to the exact Next.js origin. Open **Lead enrichment** in the app and enter the `APP_API_TOKEN`; the token is session-scoped, while provider keys remain on the server.

To use the Clay completion webhook, register the public endpoint using Clay’s supported CLI (`clay webhooks create https://<api-host>/api/webhooks/clay`) and set the returned ID and one-time signing secret in `CLAY_WEBHOOK_ID` and `CLAY_WEBHOOK_SIGNING_SECRET`. A local-only host cannot receive Clay callbacks; polling still works.

### Frontend API URL

The dashboard defaults to `http://localhost:8000`. Set `NEXT_PUBLIC_ENRICHMENT_API_URL` at build time when the FastAPI service is hosted elsewhere. This is only the API base URL, never a provider key.

### Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Build and run for production

```bash
npm run build
npm run start
```

### Run lint

```bash
npm run lint
```

### Run backend unit tests

```bash
python -m unittest discover -s backend/tests
```

## Project Structure

```text
MAPPED.AI/
├── backend/
│   ├── main.py                       # FastAPI, auth, job API, signed Clay callback
│   ├── models.py                     # PostgreSQL enrichment and verification models
│   ├── hunter_service.py             # Hunter v2 requests, retry, pacing, cache
│   ├── clay_service.py               # Clay routine batch execution and polling
│   ├── company_discovery.py          # Domain normalization and Hunter discovery
│   ├── email_enrichment.py           # Company, founder, lead, and email persistence
│   ├── email_verification.py         # Hunter verification results
│   ├── provider_utils.py             # Retry, request pacing, provider response cache
│   ├── schemas.py                    # Validated API input models
│   └── requirements.txt              # FastAPI/Postgres service dependencies
├── src/
│   ├── app/
│   │   ├── discover/page.tsx         # Startup directory, search, filters, rankings
│   │   ├── generator/page.tsx        # Email selection, editing, copy, draft save
│   │   ├── profile/page.tsx          # Editable profile and resume upload
│   │   ├── startups/[id]/page.tsx    # Startup detail page
│   │   ├── tracker/page.tsx          # Outreach records, filters, and status updates
│   │   ├── globals.css               # App styling and responsive breakpoints
│   │   ├── layout.tsx                # Root layout, metadata, shared shell
│   │   └── page.tsx                  # Dashboard and outreach statistics
│   ├── components/
│   │   ├── AppShell.tsx              # Sidebar navigation and shared application frame
│   │   ├── MatchBreakdown.tsx        # Match explanation and score details
│   │   ├── StartupMatchPanel.tsx     # Profile match on startup detail
│   │   └── TrackStartupButton.tsx    # Add a startup to local outreach tracking
│   ├── data/
│   │   └── startups.json             # Bundled sample startup records
│   └── lib/
│       ├── email.ts                  # Deterministic, grounded email generation
│       ├── matching.ts               # Weighted profile-to-startup matching
│       ├── resume.ts                 # Local TXT/PDF extraction and validation
│       ├── startups.ts               # Startup record type and JSON export
│       └── storage.ts                # Profile/outreach types and localStorage helpers
├── eslint.config.mjs
├── next.config.ts
├── package.json
├── package-lock.json
├── postcss.config.mjs
├── tsconfig.json
└── README.md
```

## Screenshots

Screenshot assets have not been added to the repository yet. Add them at the paths below to replace these placeholders:

| Screen | Screenshot placeholder |
| --- | --- |
| Dashboard | `docs/screenshots/dashboard.png` |
| Startup discovery | `docs/screenshots/startup-discovery.png` |
| Profile | `docs/screenshots/profile.png` |
| Email generator | `docs/screenshots/email-generator.png` |

## Limitations

- The “AI-Powered” label is aspirational: matching and email copy generation are deterministic local logic, not an AI model.
- The startup directory is a small static sample and can become stale; its contents are not sourced or verified by an automated process.
- The bundled startup seed data does not contain discovered or verified founder emails; use the separate enrichment workspace for provider lookups. Some seed profile URLs are absent or unverified.
- The new enrichment module does not scrape websites or dashboards. Founder discovery depends on Hunter’s public business data and an optional configured Clay routine; if neither yields founder details, it does not invent them.
- Live email status comes from Hunter’s verifier. Inferred addresses are never treated as verified merely because a provider returned them. `accept_all`, `unknown`, and mock statuses are not labelled valid.
- The API token is a shared single-workspace credential. It provides API access control but does not isolate multiple customers; use an identity provider, per-user authorization, and tenant-scoped data before operating as a multi-tenant SaaS.
- The in-process worker and pacing are suitable for a single backend instance. Multi-instance production requires a shared provider rate limiter, deployment-grade migrations, and operational monitoring.
- Resume extraction reads text in PDF and TXT files only. It does not OCR scanned documents, infer structured profile fields, or retain the uploaded file.
- Profile and outreach information lives in the current browser’s `localStorage`. It is not synchronized to an account or across devices and can be removed by clearing browser data.
- Email drafts can be copied and tracked, but the app does not send email or confirm whether an email was sent or received.
- Tracker statuses and dates are manually maintained. Follow-up reminders, automated outreach, and reply detection are not implemented.
- The frontend has no test script configured in `package.json`; the backend includes focused tests runnable with `python -m unittest discover -s backend/tests`.
- The Google Fonts stylesheet requires a network connection to load those fonts; system sans-serif fallbacks are configured.

## Future Improvements

- Multi-tenant authentication, roles, and workspace-scoped records for enrichment
- Additional public company/founder sources with source-level provenance and consent controls
- Gmail integration with explicit user approval before sending
- Follow-up scheduling and automation
- Advanced AI-assisted matching and email suggestions, with transparent data handling
- CRM integrations
- Response analytics and outreach performance reporting

## Privacy and Safety

Profile information, extracted resume text, and outreach records are stored in browser `localStorage` on the current device. Resume parsing runs locally; the original file is not uploaded or saved. Do not enter information into a shared browser profile if it should remain private.

OutreachIQ does not send emails or scrape authenticated provider dashboards. The optional enrichment service calls official Hunter and Clay APIs for publicly available professional data; it stores provider/source attribution and does not infer a verified state from an email pattern. Review source data and provider terms before using enriched leads. Profile and outreach data remain in browser `localStorage`; enrichment records are stored in the configured PostgreSQL database.

## Author

**Developer:** [Developer Name](https://github.com/your-github-username)

**GitHub:** [@your-github-username](https://github.com/your-github-username)
