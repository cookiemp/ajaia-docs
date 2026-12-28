# AI-Native Workflow Note

## Tools used

- **Antigravity IDE agent** (with Claude and Gemini models) for planning, implementation, adversarial code review, and test authoring.
- **Supabase MCP server** to provision a dedicated Postgres project (`ajaia-docs`), apply the schema, seed starter data, and run automated security advisors directly from the agent loop.
- **Vitest and Playwright** for automated unit, integration, and end-to-end browser verification.

## How the workflow was structured

Before writing application code, I set up a **Skill-to-Phase Binding Matrix** in `PROCESS.md` that bound specific engineering practices (architecture planning, TypeScript discipline, Supabase security checks, UI craft guidelines, TDD, and two-round adversarial review) to each phase of the build.

The build followed four vertical slices:

1. **Foundation and schema:** Next.js App Router scaffold, Postgres tables, seed script, centralized permission module, cookie session, and dashboard.
2. **Editor and autosave:** Tiptap v3 rich-text editor, inline rename, 700 ms debounced autosave, and 409 conflict guard.
3. **Sharing and enforcement:** Share dialog, Viewer/Editor server enforcement, and owner-only delete.
4. **File import:** `.txt`, `.md`, and `.docx` upload with client/server validation and HTML sanitization.

## Where AI materially sped up work

- **Database provisioning and schema verification:** Using the Supabase MCP server eliminated manual dashboard clicking for creating the project, running DDL, seeding starter documents, and checking Postgres security lints.
- **Pre-coding plan critique:** Running two structured self-critique rounds before writing code surfaced concrete risks early: Vercel's 4.5 MB body limit conflicting with a 5 MB upload cap, silent overwrites between concurrent editors, and Tiptap SSR hydration mismatches (`immediatelyRender: false`).
- **Test authoring:** Generating a full 19-case role-by-action permission matrix, XSS sanitizer tests, a real `.docx` buffer test via `docx` + `mammoth`, and a multi-user Playwright E2E suite in parallel with implementation.

## What AI-generated output I changed or rejected

- **Upload size limit (5 MB -> 4 MB):** My initial brief specified 5 MB. During plan critique, we caught that Vercel rejects serverless request bodies over 4.5 MB, so I locked the cap to 4 MB and documented the platform constraint.
- **Server-side HTML sanitization:** The initial plan relied only on Tiptap's client schema to filter HTML on load. I overrode this to require `sanitize-html` on the server on every save and import so stored XSS is blocked even on direct API requests.
- **Seeded starter documents:** I added a requirement to seed three realistic documents with pre-configured shares so reviewers immediately see "My documents" vs. "Shared with me" on first load instead of an empty dashboard.
- **Dropped over-engineered proposals:** Rejected signed JWT cookies for mock demo users, rejected adding an ORM or React Query for six endpoints, and rejected installing a separate `@tiptap/extension-underline` package after checking that `@tiptap/starter-kit` v3 bundles underline natively.
- **Replaced `Page | Pageless` toggle with proportional Zoom:** After manual UX review flagged that labeling a column-width switch "Page" implied vertical multi-page breaks, I removed it and replaced it with a Google Docs–style Zoom control (`75%`–`150%`) that scales typography and sheet width via `--doc-zoom` without `transform: scale()` cursor drift.

## Bugs caught by verification and adversarial review

- **PostgREST `PGRST201` ambiguous join:** Caught immediately by the first Playwright E2E run because `documents` joins `users` both via `owner_id` and through `document_shares`. Fixed by disambiguating with `users!documents_owner_id_fkey!inner(name)`.
- **Next.js 16 `cacheComponents` conflict:** The Next.js 16 scaffold enabled `cacheComponents: true` by default, which conflicted with dynamic cookie-backed SSR. Removed it from `next.config.ts`.
- **409 conflict autosave loop:** Caught in Round 1 adversarial review — typing while a doomed `PATCH` was in flight could queue another save after a 409. Added `conflictRef` to halt autosaves until reload.
- **`.docx` expansion limit & malformed share UUID:** Caught in Round 1 review — added a post-conversion `MAX_CONTENT_CHARS` check in `importer.ts` and a UUID guard in `removeShare` to return HTTP 400 instead of a Postgres 500.

## Verification strategy

- **Unit tests (Vitest):** 33 tests covering the full permission matrix, HTML sanitizer XSS payloads, file validation rules, `.txt`/`.md`/`.docx` import conversion, and HTML-to-Markdown export.
- **End-to-end tests (Playwright):** Automated Chromium tests against the live Vercel production deployment covering account switching, dashboard filtering, document creation, inline rename, rich-text formatting persistence across reload, document Zoom control, Markdown `.md` file download, Viewer read-only UI + direct API HTTP 403 check, Editor upgrade, and `.md` file import + `.png` rejection.
- **Visual inspection & Phase 4 polish:** Audited all 4 desktop screenshots before and after a focused polish sprint that added uniform-stroke toolbar icons with keyboard-shortcut tooltips, anchored save status, `Ctrl+S` save flushing, live word/character counts, owner/email rows + duplicate filtering in the Share dialog, local-timezone timestamps, Export to Markdown / Print-PDF, and a proportional Zoom control (`75%`–`150%`, replacing a misleading `Page | Pageless` width toggle after human UX review).
