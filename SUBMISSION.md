# Ajaia AI-Native Full Stack Developer Assessment — Submission Index

## Links

- **Live deployment URL:** https://ajaia-docs-sigma-ashen.vercel.app
- **Walkthrough video (3–5 min):** https://youtu.be/XfKiAOg28xc

## What is included in this folder

| File / Folder | Description |
| :--- | :--- |
| `ajaia-docs/` | Full Next.js + TypeScript + Tiptap + Supabase Postgres source code. |
| `ajaia-docs/README.md` | Local setup, environment variables, one-command seed/test/run instructions, and supported file types. |
| `ajaia-docs/ARCHITECTURE.md` | Architecture overview, key engineering decisions, tradeoffs, and next-step roadmap. |
| `ajaia-docs/AI_WORKFLOW.md` | Concise summary of AI tools used, where AI accelerated delivery, human overrides, and verification. |
| `PROCESS.md` | Detailed engineering and AI process log recorded across all phases and slices. |
| `screenshots/` | Desktop screenshots of the dashboard, editor, and sharing modal captured via Playwright. |

## Test accounts (no password required)

Use the **Active demo account** dropdown in the top-right header to switch instantly between users:

1. **Alice Chen (`alice@ajaia.dev`)** — Default user. Owns `Q3 Product Launch Brief` (shared with Bob as Editor and Priya as Viewer) and `Alice Private Scratchpad` (private). Viewer on `Engineering Onboarding Guide`.
2. **Bob Morales (`bob@ajaia.dev`)** — Owns `Engineering Onboarding Guide`. Editor on `Q3 Product Launch Brief`.
3. **Priya Patel (`priya@ajaia.dev`)** — Viewer on `Q3 Product Launch Brief`.

### Quick 60-second reviewer test flow

1. Open the live URL as **Alice Chen**. Observe **My documents** vs. **Shared with me**.
2. Click **Q3 Product Launch Brief**, edit text with Bold/Italic/Underline/Headings/Lists, watch **Saved** appear, and refresh the page to confirm persistence.
3. Click **Share** to inspect or adjust Viewer/Editor permissions.
4. Switch the header dropdown to **Priya Patel** and confirm the document switches to **View only** (no toolbar, server blocks direct `PATCH` with HTTP 403) and Alice's private doc is hidden.
5. Return to the dashboard and click **Import file** to upload any `.txt`, `.md`, or `.docx` file (up to 4 MB) into a new editable document.

## Status: working vs. intentionally deferred

### Working end to end
- Document creation, inline rename, rich-text editing (H1–H3, bold, italic, underline, bulleted & numbered lists, undo/redo, `75%`–`150%` Zoom control, `Ctrl+S` shortcut, live word/character counts), and reopen with persistence in Supabase Postgres.
- 700 ms debounced autosave with `Saved` / `Saving...` / `Error + Retry` status and HTTP 409 optimistic concurrency conflict protection.
- File import for `.txt`, `.md`, and `.docx` (up to 4 MB) with client + server validation and server-side HTML sanitization, paired with **Export to Markdown (`.md`)** and **Print / Save as PDF**.
- Owner / Editor / Viewer sharing model with server-side enforcement, avatar/email collaborator rows, duplicate-share filtering, instant dashboard title filtering, and owner-only document deletion.
- 33 Vitest unit tests and 5 Playwright end-to-end tests passing against the live Vercel deployment.

### Intentionally deferred (timebox tradeoffs)
- Real-time multiplayer cursors / CRDTs (WebSockets).
- Comments, suggestion mode, and document version history.
- OAuth / password authentication (demo switcher used per assignment guidance).

### What I would build next (2–4 hours)
- Version history snapshots with one-click restore.
- Real-time collaborative editing via Yjs + Supabase Realtime.
- Export to `.docx` and Postgres full-text search on the dashboard.
