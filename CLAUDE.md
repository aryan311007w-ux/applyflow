# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

JobDrop Tracker — a private, client-only job-application tracker. No backend, no build step, no dependencies to install. Plain HTML/CSS/JS; Excel read/write comes from SheetJS bundled locally as `xlsx.full.min.js` (vendored, do not edit).

## Running / developing

- **Run:** open `index.html` directly in a browser. There is no dev server, build, lint, or test tooling.
- **Cache-busting:** `index.html` loads `app.js?v=N`. Bump `N` when changing `app.js` so browsers reload it.
- **Inspect app state:** everything lives in `localStorage` under `job_tracker_state_v1` (data) and `job_tracker_theme` (light/dark). Clear via the **Clear all** button or `localStorage.removeItem("job_tracker_state_v1")` in the console.

## Architecture

Three source files do all the work:

- `index.html` — static shell. Buttons call global functions in `app.js` via inline `onclick`; a few listeners are wired in the `DOMContentLoaded` block at the bottom of `app.js`. The Add-company modal lives here; the column-map modal is injected at runtime.
- `style.css` — theming via `data-theme="light|dark"` on `<html>` and CSS custom properties.
- `app.js` — all logic. No modules; functions are globals on `window`.

### Data model & rendering

- The whole app is one in-memory array `companies` (each item: `id, company, city, region, match, tech, star, website, linkedin, email, sentDate, notes, statusKey, history[]`). Mutations call `save()` (writes localStorage) then `render()`.
- `load()` runs a migration/backfill pass so older saved records gain new fields (e.g. legacy `flutter` → `match`, re-resolves `region`). Keep that pass backward-compatible.
- `render()` is a full re-render from `companies`, filtered by `matches()` and ordered by `sortList()` (starred always float to top). Paginated at `PAGE_SIZE` (80) with a "Show more" button; `lastViewSig` resets paging only when filters/search/sort change, not on data edits.
- Status history: `setStatus()` unshifts a `{from,to,date}` record into `history`. History HTML is built lazily on first open (`toggleHist`).
- Inline editing uses `contenteditable` spans (`editable()`), committing on blur through `editField()` — only fields in the `EDITABLE` allowlist can be written this way.

### Two things you'll likely be asked to change

- **Statuses:** the `STATUSES` array (top of `app.js`) is the single source of truth — key, label, color. Adding/renaming/recoloring a status here propagates to the pipeline bar, filter chips, stats, and the per-row select automatically. Old saved data referencing a removed status key falls back to `not_sent`.
- **The "Match" flag:** `MATCH_LABEL` (top of `app.js`) renames the generic yes/no flag everywhere in the UI. It's a display label only; the stored field is `match` (boolean).

### Import pipeline (the most involved part)

Import accepts `.xlsx` and `.csv`, reads **every sheet**, and is duplicate-safe (skips companies already present by lowercased name). Flow:

`handleXlsxImport` (reads file via SheetJS) → `startImport` → if any sheet has an auto-recognizable Company header, `importRows` runs directly; otherwise `openMapModal` shows a column-mapping dialog whose result becomes the `aliasMap` passed to `importRows`.

Key pieces to know when touching import:
- `IMPORT_ALIASES` maps many header spellings (English + Arabic) to internal field names. Extend this to recognize new column names automatically.
- Country resolution is deliberate: `resolveCountry(regionRaw, city, sheetName)` picks explicit country → city→country lookup → city-as-country → the sheet/tab name (only if it's a known country) → `"Other"`. Backing tables `COUNTRY_CANON` and `CITY_COUNTRY` handle Arabic and English inputs. A sheet named e.g. "Gulf" acts as the country for rows lacking one.

### Localization note

The original data was bilingual (Arabic/English), so normalization functions (`normalizeStatus`, `canonCountry`, import aliases, `deriveMatch`/`importTruthy`) intentionally accept Arabic strings. Preserve these mappings when refactoring.

### Export

`exportXlsx` (SheetJS) and `exportJson` (raw backup). `CSV_COLS` defines the exported column order/labels; export headers are themselves valid import aliases, so an exported file re-imports cleanly.
