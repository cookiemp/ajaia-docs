# Architecture and Tradeoffs

## System overview

Ajaia Docs is a single Next.js App Router application backed by Supabase Postgres.

- **Server Components** (`src/app/page.tsx`, `src/app/docs/[id]/page.tsx`) read the active demo user from an HTTP-only cookie (`ajaia_user`) and query Postgres through `src/lib/documents.ts`.
- **Route Handlers** (`src/app/api/**`) handle all mutations (`POST`, `PATCH`, `DELETE`) and multipart file imports, returning explicit HTTP status codes (`200`, `201`, `400`, `403`, `404`, `409`).
- **Database boundary:** `src/lib/db.ts` imports `server-only` and connects with `SUPABASE_SECRET_KEY`. Row Level Security (RLS) is enabled on all three tables (`users`, `documents`, `document_shares`) with no public policies, so the browser cannot query tables directly.

## Core design decisions

### 1. Centralized permission policy

Every read and write passes through `can(role, action)` in `src/lib/permissions.ts` and `authorize()` in `src/lib/documents.ts`.

| Role | View | Edit | Rename | Share | Delete |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Owner | Yes | Yes | Yes | Yes | Yes |
| Editor | Yes | Yes | Yes | No | No |
| Viewer | Yes | No | No | No | No |

Hiding the toolbar in the UI is only for usability. The server enforces the same matrix on every route and returns HTTP 403 when a Viewer attempts to `PATCH` or `DELETE` a document. Requests for nonexistent documents and unauthorized documents both return HTTP 404 to avoid ID enumeration.

### 2. HTML storage with server-side sanitization

Documents are stored as sanitized HTML (`text`) rather than Tiptap JSON (`jsonb`).

- **Why:** Imported `.md` (`marked`) and `.docx` (`mammoth`) files already convert directly to HTML, avoiding a server-side HTML-to-ProseMirror-JSON conversion step.
- **Safety:** `sanitizeDocumentHtml()` (`sanitize-html`) runs on the server on every save and import, allowing only the tags the editor produces (`p`, `h1`–`h3`, `strong`, `em`, `u`, `ul`, `ol`, `li`, `blockquote`, `code`, `pre`, `hr`, `br`) and stripping all attributes, scripts, and event handlers. The client never uses `dangerouslySetInnerHTML`; Tiptap parses HTML through its own schema.
- **When to revisit:** If real-time CRDT collaboration (Yjs) is added later, switching storage to ProseMirror JSON or Yjs binary snapshots makes merging cleaner.

### 3. Optimistic concurrency control (`version` column)

Each document carries an integer `version`. Every `PATCH` includes `baseVersion` and updates conditionally (`WHERE id = $id AND version = $baseVersion`).

- If another editor saved first, Postgres updates zero rows and the API returns HTTP 409.
- The editor stops scheduling further autosaves and displays a banner prompting the user to reload the latest version.
- Within a single tab, an in-flight save queue (`inFlightRef` + `pendingRef`) ensures rapid typing never sends two overlapping `PATCH` requests with the same `baseVersion`.

### 4. File import capped at 4 MB

Vercel serverless functions enforce a 4.5 MB request body ceiling. Capping uploads at 4 MB (validated on both client and server) prevents opaque platform 413 errors and gives users clear feedback. In addition, `importFileToDocument` checks that the converted HTML stays under 1,000,000 characters to guard against compressed `.docx` expansion bombs.

### 5. Continuous canvas, Zoom control, and Print-to-PDF export

Rather than attempting brittle live DOM page-splitting (which breaks cursor selection and copy/paste across page boundaries in contenteditable editors), the editor commits to a continuous document sheet paired with a Google Docs–style **Zoom** control (`75%`, `90%`, `100%`, `125%`, `150%`). We deliberately removed an earlier `Page | Pageless` width toggle because labeling it "Page" implied vertical multi-page breaks when it only changed column width.

- **Proportional Zoom without `transform: scale()`:** Zoom updates a CSS custom property (`--doc-zoom`) that scales `.doc-prose` typography (`em`-based headings and body) and the sheet `max-width` proportionally, keeping Tiptap cursor coordinates, text selection, and scrolling crisp.
- **Export to Markdown (`.md`):** Handled client-side by a pure, unit-tested HTML-to-Markdown converter (`src/lib/exporter.ts`) scoped to the exact tag allowlist the editor produces, avoiding a heavy conversion library.
- **Export to PDF:** Handled via `@media print` CSS (`window.print()`) that strips all header, toolbar, and button chrome and resets `--doc-zoom` to `1` so the browser's native Print / Save as PDF engine always prints clean 100% pagination without server-side headless Chromium overhead.

### 6. Mock auth via HTTP-only cookie

The assignment explicitly permits seeded accounts. The header user switcher sets an HTTP-only `ajaia_user` cookie (`SameSite=Lax`, `Secure` on HTTPS) containing a demo user UUID, which the server validates against the `users` table on every request. Signing the cookie was deliberately skipped because any reviewer can freely switch demo users anyway; the real enforcement boundary is document-level authorization.

## Intentional scope cuts

To deliver a polished, reliable core within the 4-hour timebox, the following were deliberately excluded:

- **Real-time multiplayer cursors / CRDTs (WebSockets / Yjs):** Replaced by debounced autosave + 409 conflict detection.
- **OAuth / password authentication:** Replaced by 3 seeded accounts with an instant switcher so reviewers can test sharing in seconds.
- **Comments, suggestion mode, and version history:** Deferred until core editing, sharing, and import/export are battle-tested.
- **ORM / client caching layer (Prisma, React Query):** Skipped in favor of direct `supabase-js` queries and native `fetch` across six endpoints.

## What I would build next (2–4 hours)

1. **Document version history:** Snapshot `content` into a `document_versions` table on save or every N minutes, with one-click restore.
2. **Real-time presence and collaborative editing:** Add Yjs + Hocuspocus or Supabase Realtime Broadcast so two editors can type concurrently without 409 conflicts.
3. **Export to `.docx` and server-rendered PDF:** Complement the shipped client-side Markdown export and `@media print` PDF flow with native `.docx` generation.
4. **Full-text search and filtering** on the dashboard using Postgres `tsvector`.
