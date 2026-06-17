# Upwork Radar OS

A local-first Chrome extension that scores and triages Upwork job listings against your own skills/preferences, right inside a side panel — no servers, no accounts, no telemetry.

## What it does

- Scrapes job cards from `upwork.com` as you browse (content script + `MutationObserver`, debounced).
- Scores each job against a profile you control: skills, domains, domain weights, minimum budget, and keywords to avoid.
- Stores everything locally in IndexedDB (via Dexie) — jobs, scores, and your profile never leave the browser on their own.
- Lets you copy a job (or a batch of jobs) to your clipboard as JSON, or as a structured "AI Package" prompt you can paste into the AI chat tool of your choice (Claude, ChatGPT, Gemini, etc.) for a deeper second-opinion review.

## Install / build

```bash
npm install
npm run build
```

This produces an unpacked extension in `dist/`. Load it via `chrome://extensions` → "Load unpacked" → select `dist/`.

For active development with hot reload:

```bash
npm run dev
```

## Permissions and why

| Permission | Why |
|---|---|
| `sidePanel` | Renders the main UI |
| `storage` | Required by Chrome for extension state |
| `activeTab` / `tabs` | Find your open Upwork tab to trigger a manual scan |
| `scripting` | Required for MV3 messaging to the content script |
| `clipboardWrite` | Powers "Copy AI Package" / "Copy JSON" |
| `host_permissions: upwork.com` | The content script only ever runs on Upwork |

The extension does not request `clipboardRead` — it only ever writes to your clipboard, never reads it.

## Privacy

- All scraped job data and your profile are stored only in local IndexedDB (`UpworkRadarDB`). There is no backend, no analytics, and no background network requests.
- Data leaves the browser only when you explicitly click a "Copy" action, which writes to your system clipboard for you to paste elsewhere.
- By default, the "Copy AI Package" export excludes client financial details (total spend, hire rate, country, rating) — only payment-verification status is included. You can opt in to including full client details from Settings.
- Scraping job listings may be subject to Upwork's Terms of Service; use at your own discretion.

## Configuring your profile

Open the side panel → Settings tab. Your skills, avoid-keywords, domain weights, and minimum budget are editable there and persist locally. The defaults shipped in this repo are generic placeholders — nothing personal is hardcoded into the source.

## License

No license has been chosen yet for this project. If you intend to publish this publicly, add a `LICENSE` file with the terms you want.
