# Easy Read Desk

A project-based reading platform that turns hard technical documents into easy reads for a UI/UX designer.

Pick a project, then read it section by section:

- **Overview**: the project at a glance (sections drawn as binder dividers) and a plain-language product summary with a diagram of its main parts.
- **Proposal, Requirements, References**: every document becomes a one-sentence summary, an everyday analogy, a diagram, key points, "What this means for your design", a glossary and a question box.
- **Reference vs Requirement**: a coverage check showing whether each reference product covers each requirement (covered, partly, missing, not stated), with a reason.

Red is the primary colour; dark mode is charcoal and red.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The whole app: one self-contained page (HTML, CSS and JavaScript). |
| `PRODUCT.md` | Product context: who it's for, what it does, constraints. |
| `.impeccable/surfaces/index-html.md` | The design direction ("index dividers") and its rules. |
| `seed/seed.json` | The sample project data: Basin modeling platform with DionisosFlow and TemisFlow references, sample requirements and a sample coverage check. |

## How it runs

`index.html` is built to run as a Claude artifact. There it uses two Claude capabilities:

- `db` saves projects and documents so they persist between visits.
- `sample` asks Claude to simplify documents, write project summaries, run the coverage check and answer questions.

Opened anywhere else (a local file, GitHub Pages), the page still loads but saves to that browser only, and the Claude features (adding documents, summaries, coverage check, questions) are switched off, because they need the Claude artifact runtime.

Libraries are loaded on demand from cdnjs: pdf.js 2.16.105 (PDF files) and mammoth 1.6.0 (Word files). The font is Onest from Google Fonts.
