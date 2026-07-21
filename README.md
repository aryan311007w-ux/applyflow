# JobDrop Tracker

[![Live demo](https://img.shields.io/badge/demo-live-2f6df6)](https://abdallahabusnineh.github.io/jobdrop-tracker/)
[![License: MIT](https://img.shields.io/badge/license-MIT-16a34a)](LICENSE)
![No backend](https://img.shields.io/badge/backend-none-6b7280)

A tiny, private job-application tracker that runs entirely in your browser. **No backend, no signup, no cloud** — your data lives only in your browser's local storage. Drop in a spreadsheet and start tracking.

**▶︎ [Try it live](https://abdallahabusnineh.github.io/jobdrop-tracker/)** — nothing to install; your data never leaves your browser.

<!-- Tip: drop a screenshot or GIF here — it's the first thing visitors look for.
     Save one as docs/screenshot.png and uncomment:
![JobDrop Tracker screenshot](docs/screenshot.png)
-->

## Features

- **Import any spreadsheet** — drop an `.xlsx` or `.csv` file and map your columns to the app's fields. Reads every sheet in the workbook.
- **Status pipeline** — Not sent → Applied → Replied → Interview → Offer / Rejected / No response, with a visual pipeline bar and per-status counts.
- **History log** — every status change is timestamped so you can see how each application progressed.
- **Follow-up reminders** — flags applications you sent 7+ days ago with no reply.
- **Star** priority targets and a customizable **Match** flag (rename it to "Remote", "Senior", "Dream job", …).
- **Country filter** — a dropdown built automatically from your data.
- **Search**, **sorting**, inline editing, **dark mode**.
- **Export** back to Excel or a JSON backup at any time.

## Quick start

**Fastest:** just open the [live demo](https://abdallahabusnineh.github.io/jobdrop-tracker/) — it runs the exact same code from this repo.

**Or run it locally:**

1. Download or clone this repo.
2. Open `index.html` in your browser. That's it — the app starts empty.
3. Click **Import Excel** and pick your file (or start with [`template.xlsx`](template.xlsx)), or use **+ Add company**.

No build step, no dependencies to install. Everything is plain HTML/CSS/JS.

## Importing your data

The importer recognizes common column names automatically (Company, City, Country, Status, Website, Email, LinkedIn, Notes, …). If it can't recognize your columns, a **mapping dialog** appears so you can match each field to one of your columns. Only **Company** is required.

- Multiple sheets are all imported. A sheet's **name is used as the country** when a row has none (e.g. a sheet called "Gulf").
- Re-importing the same file won't create duplicates — companies already in your list are skipped by name.
- Accepts both **`.xlsx`** and **`.csv`** files.
- See [`template.xlsx`](template.xlsx) for the expected layout.

## Don't have a list yet? Let AI build one

Paste the prompt below into **Claude, ChatGPT, or Gemini**, replace the parts in `[brackets]`, and it will generate a spreadsheet you can drop straight into the tracker. Assistants with file tools will produce an `.xlsx`; the rest will give you CSV you save as `.csv` — **both import**.

````text
You are helping me build a job-application list that I will import into a tracker app.
The import is strict about format, so follow every rule exactly.

MY SEARCH
- Role / job title: [e.g. Flutter developer]
- Location(s) or countries: [e.g. Jordan, UAE, or "Remote"]
- Seniority: [e.g. mid / senior]
- Must-haves: [e.g. remote-friendly, uses Flutter, English-speaking]
- How many companies: [e.g. 40]

OUTPUT FORMAT
Produce a spreadsheet with ONE sheet named "Jobs". The FIRST row must be these 11
column headers, spelled and ordered EXACTLY like this:

Company | City | Country | Match | Tags | Status | Date sent | Website | Email | LinkedIn | Notes

Then one row per company. Example of a correctly filled row:

Acme Corp | Amman | Jordan | Yes | Flutter, Remote, Senior | Not sent | | https://acme.example/careers | careers@acme.example | https://linkedin.com/company/acme | Actively hiring mobile devs; remote-friendly

RULES FOR EACH COLUMN
- Company: the employer's name (required, never blank).
- City: the main city for the role, else the company HQ city.
- Country: the country name in English (e.g. "Jordan", "UAE", "Germany", "Remote").
- Match: exactly "Yes" or "No" — "Yes" only if it strongly fits my must-haves.
- Tags: a few comma-separated keywords (tech stack, remote/on-site, etc.).
- Status: exactly "Not sent" for every row (I haven't applied yet).
- Date sent: leave completely blank.
- Website: the company's careers/jobs page if known, otherwise its main site, otherwise blank.
- Email: a real careers/HR email ONLY if you actually know it, otherwise blank.
- LinkedIn: the company's LinkedIn URL if known, otherwise blank.
- Notes: one short line — why it fits or anything useful.

HARD CONSTRAINTS
- Give me real companies that realistically hire for my role. No placeholders.
- NEVER invent fake URLs or emails. If unsure, leave that cell blank.
- Keep every value on a single line (no line breaks inside a cell).
- Use the headers verbatim — do not add, remove, rename, reorder, or translate columns.

If you can create a file, give me an .xlsx download. If you cannot, output the data as
CSV inside a code block so I can copy it and save it as list.csv.
````

Then in the app: **Import Excel** → pick the file the AI gave you (`.xlsx` or `.csv`). Columns are matched automatically; if the assistant renamed any, a quick mapping dialog lets you line them up. Re-importing later won't create duplicates.

## Customizing

Open `app.js` and edit the block near the top:

```js
const MATCH_LABEL = "Match";   // rename the yes/no flag: "Remote", "Senior", "React"…
```

Status options live in the `STATUSES` array at the top of `app.js` — add, remove, rename, or recolor them there.

## Privacy

All data is stored in your browser via `localStorage` under the key `job_tracker_state_v1`. Nothing is ever sent anywhere. Clearing your browser data (or clicking **Clear all**) removes it. Use **Backup** / **Export Excel** to keep a copy.

## Tech

Plain HTML/CSS/JavaScript. Excel reading/writing is powered by [SheetJS](https://sheetjs.com) (`xlsx.full.min.js`, bundled locally so it works offline).

## License

MIT — see [LICENSE](LICENSE).
