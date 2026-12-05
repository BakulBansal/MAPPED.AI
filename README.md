# OutreachIQ

OutreachIQ is a responsive startup outreach workspace focused on India's startup ecosystem. Discover companies, draft personalized introductions, and manage conversations from one dashboard.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Create a production build with `npm run build`, then serve it with `npm run start`.

## Features

- Dashboard with startup recommendations and outreach activity
- Searchable startup directory with category and city filters
- Startup profiles with company details and contact information
- Profile editor used to personalize email drafts
- Local template-based email generator; no paid services or API keys
- Outreach tracker with editable statuses and persistent browser storage

Startup records are stored in `src/data/startups.json`. Profile and outreach changes are persisted in the browser's localStorage on the current device.
