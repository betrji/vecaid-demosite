# Vecaid V2

**Agentic swarm intelligence for startup strategy.**

Vecaid helps founders explore market choices, challenge assumptions, and choose a useful next experiment. The current website includes an email waitlist, an interactive Swarm Lab, and founder strategy tools.

Live site: [vecaid.com](https://vecaid.com)

## Current scope

The Swarm Lab plays a curated, 12-event Frontdesk case with six selectable perspectives. Visitors can drag the network, inspect evidence, pin a voice’s reasoning, change assumptions through explicit local rules, and work through a new decision. The waitlist ribbon and network animate on entry; playback can be paused.

The current site does **not** run autonomous agents, call a model API, or produce validated startup forecasts. **OASIS from CAMEL-AI is the planned simulation engine; its integration is not implemented here.** MiroFish is a presentation reference only. The recorded case data and its provenance are in `web/case.js`.

## Run locally

Use **Node.js 24**. The current build, preview, and test scripts use Node built-ins and require no package installation or model API keys.

```sh
npm run dev
```

Open `http://localhost:3000`. The preview builds the site, applies the SQL migrations, and creates a local SQLite database under `.preview/`. Use fictional addresses when testing signup.

```sh
npm test
npm run build
node scripts/validate-artifact.mjs
```

`npm run build` creates the Worker entry point at `dist/server/index.js` and embeds the web assets. Restart the development server after source changes; the preview does not provide hot reload.

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Waitlist for new visitors; redirects joined visitors to `/swarm` |
| `/waitlist` | Public signup page and animated ribbon |
| `/swarm` | Session-gated Swarm Lab and recorded replay |
| `/workspace.html` | Session-gated founder tools, examples, and scenario calculator |
| `POST /api/waitlist` | Saves a normalized email and issues a visitor session |

Production uses a Cloudflare D1 database bound as `DB`. Signup stores each normalized email once and creates a 30-day session using a secure, HttpOnly cookie; only the session token’s hash is stored. Local preview data and production waitlist records are not included in this repository.

## Source layout

- `web/`: frontend pages, JavaScript, styles, fonts, and artwork.
- `worker/handler.mjs`: routing, signup, and session checks.
- `db/` and `drizzle/`: database schema definitions and SQL migrations.
- `scripts/`: build, local preview, and artifact validation.
- `tests/`: signup/access-control and replay-clock tests.

## Hosting

The existing live site is deployed through ChatGPT Sites. This GitHub repository is a source copy; pushing here does not automatically update the live site. The existing hosting configuration is retained for the current project. A separate deployment requires a Worker-compatible host, a `DB` D1 binding, and the SQL migrations.

Do not publish `web/` directly through GitHub Pages or another static host: that would bypass the Worker’s waitlist gate and omit the signup backend.

## Assets and licensing

Bundled font license notices are kept alongside the fonts in `web/welcome-assets/`. No open-source license has been selected for Vecaid’s application code or brand assets.
