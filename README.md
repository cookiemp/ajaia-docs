# Ajaia Docs

Live demo: https://ajaia-docs-sigma-ashen.vercel.app  
Walkthrough video: https://youtu.be/XfKiAOg28xc

A collaborative rich-text document editor built with Next.js App Router, TypeScript, Tiptap, and Supabase Postgres.

## Architecture and key trade-offs

- **Optimistic concurrency control.** Edits autosave after 700 ms of inactivity with explicit status states (`Saved`, `Saving...`, `Save failed` with retry). Every `PATCH` checks the document `version` on the server and returns HTTP 409 with a reload prompt if another editor saved first, avoiding silent overwrites without WebSocket/CRDT overhead.
- **Server-enforced RBAC.** Owners grant `Viewer` or `Editor` access, change roles, revoke shares, or delete documents. Viewers get a read-only editor with no toolbar, and every write route enforces permissions on the server with HTTP 403.
- **Safe file import and export.** Client and server validate `.txt`, `.md`, and `.docx` uploads up to 4 MB to stay below Vercel's 4.5 MB serverless body limit. Converted HTML passes through a strict `sanitize-html` tag allowlist before saving and renders through Tiptap's schema without `dangerouslySetInnerHTML`. Documents export to Markdown or print-ready PDF.
- **Automated verification.** Covered by 33 Vitest unit tests (permissions matrix, HTML sanitizer, file importers, Markdown exporter) and 5 Playwright end-to-end tests. Three seeded demo accounts (`alice@ajaia.dev`, `bob@ajaia.dev`, `priya@ajaia.dev`) allow instant role switching without OAuth setup.

## Local setup

```bash
npm install
cp .env.example .env.local   # set SUPABASE_URL and SUPABASE_SECRET_KEY, then run supabase/schema.sql
npm run db:seed
npm run dev
```
