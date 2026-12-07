# Easy Read Desk

A project-based reading platform that turns hard technical documents into easy reads for a UI/UX designer.

Pick a project, then read it section by section:

- **Overview**: the project at a glance (sections drawn as binder dividers) and a plain-language product summary with a diagram of its main parts.
- **Proposal, Requirements, References**: every document becomes a one-sentence summary, an everyday analogy, a diagram, key points, "What this means for your design", a glossary and a question box.
- **Reference vs Requirement**: a coverage check showing whether each reference product covers each requirement (covered, partly, missing, not stated), with a reason.

Red is the primary colour; dark mode is charcoal and red.

## Stack

Nuxt 4 (Vue 3), Tailwind CSS v4, and the Anthropic TypeScript SDK on the server.

| Path | What it is |
| --- | --- |
| `app/app.vue` | Page shell: top bar, project header, divider tabs, the sheet and the dialogs |
| `app/components/` | One component per view (Overview, Section, Reader, Compare) plus diagrams, cards and dialogs |
| `app/composables/useDesk.ts` | The library (projects, documents, originals, coverage checks) and every action |
| `app/composables/useClaude.ts` | Browser client for `/api/claude` |
| `app/utils/desk.ts` | Types, section list, prompts and the clean-up of Claude's JSON |
| `app/utils/readFile.ts` | Reads PDF, Word, HTML, text and screenshots (pdf.js and mammoth load from cdnjs) |
| `app/data/sample.json` | The sample project: Basin modeling platform with DionisosFlow and TemisFlow references, sample requirements and a sample coverage check |
| `server/api/claude.post.ts` | Calls Claude (`claude-opus-5-5`) for simplifying, summaries, the coverage check and streamed answers |
| `server/api/status.get.ts` | Tells the page whether an API key is set |
| `legacy/` | The original single-file Claude-artifact version, kept for reference |

## Run locally

```bash
npm install
cp .env.example .env   # then put your key in ANTHROPIC_API_KEY
npm run dev            # http://localhost:3000
```

Without a key the app still opens and the sample project is readable. Adding documents, summaries, the coverage check and questions stay switched off.

## Deploy on Vercel

1. Import the repository in Vercel. It detects Nuxt; keep the default build settings.
2. In Project Settings > Environment Variables, add `ANTHROPIC_API_KEY`.
3. Redeploy.

Each visitor's library is saved in their own browser (localStorage), so nothing is shared between devices. The Claude route spends your API key for anyone who can open the site: turn on Vercel's Deployment Protection (password or Vercel Authentication) if the URL is not private.
