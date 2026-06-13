# Med Study Tool

Adaptive study and preparation tool for medical students — rotation planning, daily check-ins, mistake analytics, AnKing integration, OSCE simulation, and rubric-based grading.

## Content Repository

Canonical topic content lives in `content/`. **Read this first** before external research.

- **OBGYN:** 37 topics seeded from Med Ed pre-reading PDFs → `content/obgyn/`
- Browse and edit in the app: **Content Library** (`/content`)
- Regenerate topic stubs: `node scripts/bootstrap-obgyn-content.js`

See [content/README.md](content/README.md) for the source-of-truth policy.

## Features

- **Rotation planner** — Schedule OME videos, pair UWorld topics, build AnKing tag sets
- **Daily check-in** — Log UWorld totals/incorrects, Anki incorrects, OME progress
- **Mistake log** — Track QIDs with error-reason taxonomy (content vs test-taking)
- **Adaptive calendar** — Auto-adjusts focus between new content, mastery, and refresh
- **Analytics dashboard** — Accuracy trends, weak systems, error patterns
- **AnkiConnect integration** — Suspend/unsuspend cards by tag, QID lookup
- **Study aids** — Generated mnemonics, tricks, animated topic reviews
- **Rubric upload** — Grade assignments against uploaded rubrics
- **OSCE simulator** — Live roleplay with voice (STT/TTS), scratch notes, timed H&P note

## Setup

```bash
cd ~/Documents/med-study-tool
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### AnkiConnect

1. Install [AnkiConnect](https://foosoft.net/projects/anki-connect/) in Anki
2. Keep Anki open while using the Anki page

### LLM Features (optional)

Set environment variables for AI-generated content:

```bash
# .env.local
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_OSCE_MODEL=claude-opus-4-8
ANTHROPIC_STUDY_MODEL=claude-sonnet-4-6
```

OSCE encounters use the OSCE model (Opus by default). Mnemonics, quiz sheet analysis, and study aids use the study model (Sonnet by default).

Without an API key, the app uses template-based fallbacks for mnemonics, OSCE cases, feedback, and grading.

## Data

All data is stored locally in `data/med-study.db` (SQLite). Rubric uploads go to `uploads/rubrics/`.
