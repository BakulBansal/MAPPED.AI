# OutreachIQ

OutreachIQ is a responsive startup outreach workspace focused on India's startup ecosystem. Discover companies, draft personalized introductions, and manage conversations from one dashboard.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Create a production build with `npm run build`, then serve it with `npm run start`.

## Features

- Dashboard and discovery rankings using deterministic profile-match scores
- Searchable directory of 20 Indian startups with industry, location, and stage filters
- Startup profiles with company details and contact information
- Editable professional profile with education, skills, interests, preferred locations, experience, projects, and resume extraction
- Local PDF and TXT resume parsing (PDF.js); extracted text and profile data stay in browser storage
- Editable, copyable cold-email drafts grounded in profile/startup data, capped at 120 words; no email is sent
- Local outreach tracker with founder, subject, created/follow-up dates, status controls, and live dashboard statistics

Startup records are stored in `src/data/startups.json`. Profile and outreach changes are persisted in the browser's localStorage on the current device.
The startup seed includes founder names, roles, profile-link verification status, relevant skills, and work-interest summaries. Founder email addresses are omitted; unverified profile/contact information is labeled in the directory.

Match scores are calculated locally from skills (40%), industry interest (20%), project relevance (20%), experience relevance (10%), and preferred location (10%). The score breakdown and matching evidence are shown with each startup. Email drafts use only stored profile details, startup data, and those matching reasons; they can be edited, copied, and saved locally.

Outreach records and dashboard counts are stored in browser localStorage. Startup counts represent unique tracked records, and generated-email counts represent saved drafts with email text. Legacy `Sent` records migrate to `Ready to Send`, and `Follow-up` records migrate to `No Response`; sending email is not supported.
