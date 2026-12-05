# OutreachIQ

**AI-Powered Startup Outreach Platform**

OutreachIQ helps students and job seekers turn startup research into thoughtful founder outreach. Build a profile, find Indian startups that fit your interests and experience, understand why they match, and prepare a personalized email draft—all in one local-first workspace.

> **Implementation note:** “AI-Powered” describes the product direction. The current matching and email generation are deterministic, rule-based features; the app does not connect to an AI model or require an API key.

## Overview

Finding relevant early-stage companies and writing a specific, credible introduction takes research and effort. OutreachIQ brings a small curated-style startup directory, profile-based matching, editable email drafts, and an outreach tracker into one responsive dashboard.

The app is aimed at students and job seekers exploring Indian startups. It runs without a server-side application database: startup seed data ships with the project, while each browser stores its own profile and outreach records in `localStorage`.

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

## Product Workflow

1. **Create your profile.** Add background details, skills, interests, experience, projects, and preferred locations. Upload a PDF or TXT resume if you want to extract and edit its text.
2. **Discover startups.** Browse the seeded directory, search it, and apply industry, location, or stage filters.
3. **Analyze matching scores.** Compare each startup’s score and evidence with the profile fields used by the local matching algorithm.
4. **Explore startup profiles.** Review the company description, location, stage, founder details, skills, work-interest summary, website, and any listed public founder-profile link.
5. **Generate a personalized email.** Choose a startup and generate a draft when the profile contains a name and a relevant work overlap.
6. **Review and edit emails.** Update the subject and body, check the combined 120-word counter, copy the text, and save it as a draft.
7. **Track outreach.** Add a startup to the tracker, then manually update its status and follow-up date. Saved records update the dashboard statistics.

## Tech Stack

- **Framework and routing:** Next.js 16 App Router
- **Language:** TypeScript 6, with strict type checking enabled
- **UI:** React 19, custom responsive CSS, and Tailwind CSS 4 imported through PostCSS
- **Icons:** Lucide React
- **Resume parsing:** `pdfjs-dist` for client-side PDF text extraction; browser `File` APIs for TXT files
- **Data and persistence:** Bundled JSON startup seed data and browser `localStorage`
- **Linting:** ESLint 9 with `eslint-config-next`
- **Package manager:** npm, using the checked-in `package-lock.json`

The visual design is primarily implemented in `src/app/globals.css`; Tailwind is configured in the project, but the UI mainly uses custom CSS classes.

## Architecture

OutreachIQ has a Next.js frontend and statically bundled startup data, but **no application backend, API routes, remote database, authentication service, or email provider integration**. Interactive pages read and write profile and outreach data in the user’s browser. Matching and email generation are local TypeScript functions.

```mermaid
flowchart TD
    Browser["Browser UI<br/>Next.js App Router + React"]
    Pages["Dashboard · Profile · Discover<br/>Startup Profile · Generator · Tracker"]
    Seed["src/data/startups.json<br/>20 bundled startup records"]
    Match["Local matching engine<br/>Weighted, deterministic scores"]
    Email["Local email generator<br/>Rule-based templates"]
    Resume["PDF.js / browser File APIs<br/>TXT and PDF text extraction"]
    Storage[("Browser localStorage<br/>Profile and outreach records")]

    Browser --> Pages
    Pages --> Seed
    Pages --> Match
    Pages --> Email
    Pages --> Resume
    Pages <--> Storage
    Seed --> Match
    Match --> Email
```

Profile and outreach updates use browser storage events and app-specific events to refresh views in the same tab and across tabs. The app displays an error when browser storage is unavailable. The UI also loads its DM Sans and Manrope font stylesheet from Google Fonts; this is a font asset request, not an application API or an AI service.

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

The email is saved locally as a draft. OutreachIQ has no send button, SMTP setup, Gmail integration, or automatic contact lookup.

## Startup Database

The directory is bundled in `src/data/startups.json`. It currently contains 20 records with fields for startup ID and name, website, industry, description, location, stage, founder name and role, optional founder-profile URL and status, founder-contact status, relevant skills, work-interest summary, funding, team size, founding year, tags, and display metadata.

These are **sample seed records**, not a live or routinely refreshed database. The application does not include source citations, a data ingestion pipeline, or a verification workflow, so company and founder details—including funding, stage, headcount, role, and profile links—may be incomplete, outdated, or inaccurate. Treat them as leads to independently verify before relying on them. Founder email fields are empty in the seed; the app does not claim to verify founder contact information.

## Installation and Setup

### Requirements

- Node.js **20.9 or later** (as required by the installed Next.js version)
- npm
- A modern browser with JavaScript and `localStorage` enabled

### Clone and install

```bash
git clone https://github.com/BakulBansal/MAPPED.AI.git
cd MAPPED.AI
npm ci
```

### Environment variables

No environment variables, API keys, paid services, or third-party accounts are required. There is no `.env` setup for the current application.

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

## Project Structure

```text
MAPPED.AI/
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
- Founder email addresses are not provided or discovered. Some public profile URLs are absent or unverified.
- Resume extraction reads text in PDF and TXT files only. It does not OCR scanned documents, infer structured profile fields, or retain the uploaded file.
- Profile and outreach information lives in the current browser’s `localStorage`. It is not synchronized to an account or across devices and can be removed by clearing browser data.
- Email drafts can be copied and tracked, but the app does not send email or confirm whether an email was sent or received.
- Tracker statuses and dates are manually maintained. Follow-up reminders, automated outreach, and reply detection are not implemented.
- No automated test suite or test script is currently configured in `package.json`; lint and production-build commands are available.
- The Google Fonts stylesheet requires a network connection to load those fonts; system sans-serif fallbacks are configured.

## Future Improvements

- Founder email discovery and verification using consent-aware, reliable data sources
- Gmail integration with explicit user approval before sending
- Follow-up scheduling and automation
- Advanced AI-assisted matching and email suggestions, with transparent data handling
- CRM integrations
- Response analytics and outreach performance reporting

## Privacy and Safety

Profile information, extracted resume text, and outreach records are stored in browser `localStorage` on the current device. Resume parsing runs locally; the original file is not uploaded or saved. Do not enter information into a shared browser profile if it should remain private.

Users review and edit drafts themselves. OutreachIQ does not contact founders, send real emails, or automatically discover or verify email addresses. Verify startup and founder details independently before using them.

## Author

**Developer:** [Developer Name](https://github.com/your-github-username)

**GitHub:** [@your-github-username](https://github.com/your-github-username)
