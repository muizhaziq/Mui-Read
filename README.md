# Easy Read Desk

A project-based reading platform that turns hard technical documents into easy reads for a UI/UX designer.

Pick a project, then read it section by section:

- **Overview**: the project at a glance (sections drawn as binder dividers) and a plain-language product summary with a diagram of its main parts.
- **Proposal, Requirements, References**: every document becomes a one-sentence summary, an everyday analogy, a diagram, key points, "What this means for your design", a glossary and a question box.
- **Reference vs Requirement**: a coverage check showing whether each reference product covers each requirement (covered, partly, missing, not stated), with a reason.

Red is the primary colour; dark mode is charcoal and red.

## How Claude fits in

The site never calls Claude itself, so there is no API key and no API bill. Each Claude step runs in your own Claude.ai chat (any plan):

1. Press the button (Add document, Explain this product, Run the coverage check). It copies a ready-made prompt with the document text.
2. Paste it into a new Claude.ai chat. For a screenshot, attach the image in that chat too.
3. Claude replies with a block of JSON. Copy it and paste it back into the site, which turns it into the easy read, summary or coverage table.

Questions about a document work the same way, but the answer stays in Claude.ai.

## Stack

Nuxt 4 (Vue 3) and Tailwind CSS v4. No server code: everything runs in the browser.

| Path | What it is |
| --- | --- |
| `app/app.vue` | Page shell: top bar, project header, divider tabs, the sheet and the dialogs |
| `app/components/` | One component per view (Overview, Section, Reader, Compare) plus diagrams, cards and dialogs |
| `app/components/ClaudeHandoff.vue` | The copy-prompt / paste-reply panel used by every Claude step |
| `app/composables/useDesk.ts` | The library (projects, documents, originals, coverage checks), the prompts and saving Claude's replies |
| `app/utils/desk.ts` | Types, section list, prompt text and reading Claude's JSON |
| `app/utils/readFile.ts` | Reads PDF, Word, HTML and text (pdf.js and mammoth load from cdnjs) |
| `app/data/sample.json` | The sample project: Basin modeling platform with DionisosFlow and TemisFlow references, sample requirements and a sample coverage check |
| `legacy/` | The original single-file Claude-artifact version, kept for reference |

## Run locally

```bash
npm install
npm run dev   # http://localhost:3000
```

## Deploy on Vercel

Import the repository in Vercel. It detects Nuxt; keep the default build settings. No environment variables are needed.

Each visitor's library is saved in their own browser (localStorage), so nothing is shared between devices or people.
