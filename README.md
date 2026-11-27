# ApplyFlow

**An intelligent, privacy-first internship management platform — built with zero-build vanilla HTML, CSS, and JavaScript, and powered by Flagsmith Experimentation.**

[![License: MIT](https://img.shields.io/badge/license-MIT-245B45)](LICENSE)
![Backend: Local-First](https://img.shields.io/badge/storage-localStorage-456678)
![Experimentation: Flagsmith](https://img.shields.io/badge/experimentation-Flagsmith%2012.6.0-245B45)

---

## Problem Statement

Students applying to dozens of internships across different seasons, work modes, and portals struggle with three recurring breakdowns:

1. **Passive spreadsheets don't surface urgency** — approaching deadlines, upcoming online assessments (OAs), and interviews get buried inside static rows.
2. **Follow-ups fall through the cracks** — after submitting an application, students rarely know which applications have waited 7+ days without a reply, or what to write when following up.
3. **Privacy matters** — personal job notes, recruiter contacts, and interview prep shouldn't require creating an account or uploading private career data to a third-party server.

---

## Why ApplyFlow Is Different

Instead of acting as a passive table, **ApplyFlow** converts local application records into a prioritized daily action queue (**Internship Action Radar**) paired with an honest, template-driven **Follow-up Assistant** that runs completely in your browser—and uses **Flagsmith Experimentation** on anonymous visitor IDs to measure whether personalised follow-up drafts improve follow-up completion.

---

## Major Features

- **Internship-First Data Model:** Track multiple internship roles at the same company (`(company, role)` deduplication), term/season, work mode (`Remote`, `Hybrid`, `On-site`), compensation, job posting URL, recruiter/contact name, application deadline, applied date, next interview/OA date & type, and an interactive readiness checklist (`Resume`, `Cover letter`, `Portfolio`, `Referral`).
- **Overview & Status Pipeline:** Real-time counts for `Total applications`, `Applied`, `Interviews`, `Offers`, and `Rejected`, plus a segmented pipeline bar across 8 internship lifecycle stages (`Not sent`, `Applied`, `Replied`, `OA / Assessment`, `Interview`, `Offer`, `Rejected`, `No response`).
- **Internship Action Radar:** Automatically detects overdue/upcoming deadlines, upcoming interviews/OAs, and overdue follow-ups, ranked by `Critical`, `High`, and `Normal` priority.
- **Personalised Follow-up Assistant:** Generates an editable email draft from the student's actual application data (without external AI APIs or fabricated details) with one-click Edit, Copy, Email, and Mark as Followed Up controls.
- **Activity History Log:** Every status transition and completed follow-up is timestamped per application.
- **Excel / CSV Import & Export:** Multi-sheet `.xlsx` / `.xls` / `.csv` import with bilingual (English/Arabic) auto-detection and interactive column mapping, plus clean `.xlsx` export and JSON backup.
- **Light & Dark Modes:** Editorial forest-green Light and Dark themes persisted locally.

---

## Internship Action Radar

Action Radar inspects active applications locally using calendar-day calculations and surfaces at most one highest-urgency action card per application (preventing duplicate alerts):

- **Deadline Alerts (Unsubmitted `Not sent` applications):** Flags overdue deadlines (`Critical`), deadlines due today (`Critical`), and deadlines within 3 days (`High`), excluding closed/rejected opportunities.
- **Upcoming Interviews & Assessments (`nextStepDate` / `nextStepType`):** Highlights upcoming `Interview` and `OA / Assessment` dates (`Critical` for today/tomorrow, `High` for 2–3 days, `Normal` for 4+ days) with inline date/type updates directly inside the card.
- **Follow-up Required (`Applied` for 7+ days):** Flags submitted applications with a valid `sentDate` at least 7 days old and no reply, respecting a 7-day cooldown after each completed follow-up (`lastFollowupAt`).

---

## Follow-up Assistant

When an application is eligible for follow-up, ApplyFlow supports two experiences controlled by Flagsmith:

- **Control (`control` — Basic Reminder):** Displays a concise reminder noting the applied date and elapsed days, optional email link, and a **Mark as followed up** button.
- **Treatment (`personalized_draft` — Personalised Follow-up Draft):** Generates a structured, editable subject line and email body using the company name, role, applied date, recruiter/contact name (if provided), and existing notes (without inventing missing details), with **Edit message**, **Copy message**, **Open in email**, and **Mark as followed up**.

Clicking **Mark as followed up** persists `lastFollowupAt`, appends a `Follow-up sent` entry to application history, suppresses repeat reminders for 7 days, refreshes Action Radar immediately, and records the conversion event when live Flagsmith is active.

---

## Technology Stack

- **Frontend:** Vanilla HTML5, CSS3 (custom properties, responsive grid/flex), and Vanilla JavaScript (zero runtime frameworks, zero bundler required).
- **Spreadsheet Engine:** [SheetJS Community Edition](https://sheetjs.com) v0.20.3 (`xlsx.full.min.js`, vendored locally).
- **Experimentation SDK:** [Flagsmith JavaScript SDK](https://github.com/Flagsmith/flagsmith-js-client) `@flagsmith/flagsmith` v12.6.0 (`flagsmith.min.js`, vendored UMD build with `enableEvents: true`).
- **Persistence:** Browser `localStorage` (`job_tracker_state_v1`, `job_tracker_theme`, `applyflow_visitor_id`).

---

## Technical Architecture

```text
index.html
├── style.css                  # Light/Dark forest-green design system
├── xlsx.full.min.js           # Vendored SheetJS (offline .xlsx/.csv I/O)
├── flagsmith.min.js           # Vendored @flagsmith/flagsmith v12.6.0 UMD
├── flagsmith.config.local.js  # Gitignored local/deploy-time Environment Key
└── app.js                     # State, localStorage migration, Action Radar,
                               # Follow-up Assistant, and Flagsmith tracking
```

- **Backward-compatible migration:** `load()` backfills legacy `job_tracker_state_v1` records (`flutter` → `match`, Arabic statuses/cities, and new internship fields) without breaking existing data.
- **Offline resilience:** If `flagsmith.config.local.js` is absent or the network is unreachable, ApplyFlow safely degrades to its local default experience without blocking any tracker workflow.

---

## Installation (Local Development)

1. **Clone the repository:**
   ```bash
   git clone https://github.com/aryan311007w-ux/applyflow.git
   cd applyflow
   ```

2. **Serve locally over HTTP** (recommended so browser APIs and local storage behave consistently):
   ```bash
   python -m http.server 8000
   ```
   Then open `http://localhost:8000` in your browser. *(Opening `index.html` directly also works offline.)*

---

## Local Flagsmith Configuration

1. Copy the template config file:
   ```bash
   cp flagsmith.config.example.js flagsmith.config.local.js
   ```
2. Set `flagsmithEnvironmentId` in `flagsmith.config.local.js` to your **Client-side Environment Key** (never an administrator or organisation API token):
   ```js
   window.APPLYFLOW_CONFIG = {
     flagsmithEnvironmentId: "YOUR_CLIENT_SIDE_ENVIRONMENT_KEY"
   };
   ```
3. `flagsmith.config.local.js` and `flagsmith.json` are gitignored via [.gitignore](.gitignore) and will not be committed.
4. On local hosts (`localhost`, `127.0.0.1`, `file:`), a discreet **Dev preview** toggle (`Auto`, `Version A: Basic`, `Version B: Personalised`) lets you inspect both UI variants locally; dev overrides never fire Flagsmith exposure or conversion events and are disabled on production domains.

---

## GitHub Pages Deployment

ApplyFlow deploys as a pure static site via [.github/workflows/deploy.yml](.github/workflows/deploy.yml) on pushes to `main`:

1. In your GitHub repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
2. Open **Settings → Secrets and variables → Actions → Variables** and create a repository variable:
   - **Name:** `FLAGSMITH_ENVIRONMENT_ID`
   - **Value:** Your Flagsmith **Client-side Environment Key** (never an administrator API key).
3. Push to `main`. The workflow assembles `_site/` with only runtime static assets, safely generates `_site/flagsmith.config.local.js` via `JSON.stringify(process.env.FLAGSMITH_ENVIRONMENT_ID)` without logging the key or writing to the source root, and deploys to GitHub Pages.

---

## Flagsmith Experiment 1450

ApplyFlow runs a live controlled A/B experiment on Flagsmith Cloud (managed Flagsmith Warehouse):

- **Experiment Name:** `ApplyFlow Follow-up Experience` (Experiment ID: `1450`, Status: `running`)
- **Feature Flag:** `follow_up_experience` (ID: `307601`, `MULTIVARIATE`, `100%` rollout)
- **Hypothesis:** *For ApplyFlow users who need to follow up on an internship application, displaying a personalised, editable follow-up message instead of a basic reminder will increase the proportion of exposed anonymous users who complete a follow-up action.*
- **Control (`control` — 50% allocation):** Basic follow-up reminder (`renderFollowupVariantA`).
- **Treatment (`personalized_draft` — 50% allocation):** Personalised, editable follow-up message assistant (`renderFollowupVariantB`).
- **Primary Conversion Metric:** `Follow-up Completion` (Metric ID: `1513`, event name: `follow_up_completed`, aggregation: `occurrence`, expected direction: `increase`).
- **Exposure & Conversion Flow:**
  - `flagsmith.init({ environmentID, enableEvents: true, cacheFlags: true })` followed by `flagsmith.identify(visitorId)`.
  - Exposure (`$flag_exposure` via `getExperimentFlag("follow_up_experience")`) is recorded **only** when server flags are loaded, demo mode is inactive, and an eligible follow-up card is rendered in Action Radar (deduplicated per session/variation).
  - Conversion (`trackEvent("follow_up_completed")` + `flushEvents()`) fires **only** after `markFollowedUp()` successfully persists state to `localStorage` for non-demo applications.
  - **Demo Workspace exclusion:** First-time visitors start with five fictional `(Demo)` sample applications so ApplyFlow is immediately explorable. All interactions while demo mode is active are strictly excluded from Flagsmith Experiment `1450` exposures and conversion events. Visitors can click **Clear demo data & start fresh** at any time to remove only `(Demo)` records and enter their own clean workspace (preserving any real applications they added).
  - Results depend on real collected observations in the Flagsmith Experimentation dashboard and are not fabricated or pre-judged here.

---

## Privacy

- **Local-only application data:** All company names, internship roles, deadlines, recruiter names, emails, and notes remain exclusively in the user's browser `localStorage`.
- **Anonymous experimentation identity:** ApplyFlow generates a random persistent visitor ID (`anon_<uuid>` via `crypto.randomUUID()`, with a `crypto.getRandomValues` fallback) stored under `applyflow_visitor_id`.
- **Zero PII transmitted:** Only the opaque anonymous visitor ID, flag exposure (`$flag_exposure`), and `follow_up_completed` event are sent to Flagsmith. No traits, names, emails, companies, or notes are ever transmitted.

---

## Screenshots

### Desktop — Light Mode (1440px)
![ApplyFlow Desktop Light Mode](docs/screenshot-desktop-light.png)

### Desktop — Dark Mode (1440px)
![ApplyFlow Desktop Dark Mode](docs/screenshot-desktop-dark.png)

### Mobile — Light & Dark Modes (390px)
| Light Mode (390px) | Dark Mode (390px) |
| :---: | :---: |
| ![ApplyFlow Mobile Light Mode](docs/screenshot-mobile-light.png) | ![ApplyFlow Mobile Dark Mode](docs/screenshot-mobile-dark.png) |

---

## License & Attribution

ApplyFlow is released under the **MIT License** — see [LICENSE](LICENSE) (`Copyright (c) 2026 Abdallah Abusnineh`).

ApplyFlow builds upon and extends the open-source **[JobDrop Tracker](https://github.com/Abdallahabusnineh/jobdrop-tracker)** repository by Abdallah Abusnineh, preserving the original MIT license and copyright notice.

For bundled third-party libraries (`@flagsmith/flagsmith` and `SheetJS`), see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
