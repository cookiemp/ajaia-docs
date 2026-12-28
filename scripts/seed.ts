import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import { DEMO_USERS } from "../src/lib/demo-users";

// Load .env.local explicitly when run via `npm run db:seed`
import { config } from "dotenv";
config({ path: ".env.local" });

const url = process.env.SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;
if (!url || !secretKey) {
  console.error("Missing SUPABASE_URL or SUPABASE_SECRET_KEY in .env.local");
  process.exit(1);
}

const db = createClient(url, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const [alice, bob, priya] = DEMO_USERS;

const SEED_DOCS = [
  {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
    owner_id: alice.id,
    title: "Q3 Product Launch Brief",
    content:
      "<h1>Q3 Product Launch Brief</h1><p>This document tracks our core deliverables for the upcoming internal docs workspace launch. <strong>Alice</strong> owns the plan, <em>Bob</em> can edit milestones, and <u>Priya</u> has read-only access for stakeholder review.</p><h2>Key Milestones</h2><ul><li>Finalize rich-text editor toolbar and debounced autosave</li><li>Verify server-side Viewer and Editor sharing permissions</li><li>Test importing .txt, .md, and .docx drafts</li></ul><h2>Launch Checklist</h2><ol><li>Run unit and Playwright end-to-end test suite</li><li>Deploy live build to Vercel</li><li>Record 3-5 minute walkthrough video</li></ol>",
    version: 1,
  },
  {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2",
    owner_id: alice.id,
    title: "Alice Private Scratchpad",
    content:
      "<h1>Private Notes</h1><p>Only Alice can see or open this document unless she explicitly shares it.</p><ul><li>Follow up on API latency numbers</li><li>Draft onboarding notes for new engineers</li></ul>",
    version: 1,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
    owner_id: bob.id,
    title: "Engineering Onboarding Guide",
    content:
      "<h1>Engineering Onboarding Guide</h1><p>Welcome to Ajaia! Here is how to get your local environment running in under five minutes.</p><h2>First Day Steps</h2><ol><li>Clone the repository and copy <strong>.env.example</strong> to <strong>.env.local</strong></li><li>Run <em>npm run db:seed</em> to load demo users and starter docs</li><li>Start the dev server with <em>npm run dev</em></li></ol>",
    version: 1,
  },
] as const;

const SEED_SHARES = [
  { document_id: SEED_DOCS[0].id, user_id: bob.id, role: "editor" },
  { document_id: SEED_DOCS[0].id, user_id: priya.id, role: "viewer" },
  { document_id: SEED_DOCS[2].id, user_id: alice.id, role: "viewer" },
] as const;

async function main() {
  const { error: userErr } = await db.from("users").upsert([...DEMO_USERS], { onConflict: "id" });
  if (userErr) throw userErr;

  // Insert starter docs only if they don't exist yet so re-seeding doesn't wipe edits.
  const { error: docErr } = await db
    .from("documents")
    .upsert([...SEED_DOCS], { onConflict: "id", ignoreDuplicates: true });
  if (docErr) throw docErr;

  const { error: shareErr } = await db
    .from("document_shares")
    .upsert([...SEED_SHARES], { onConflict: "document_id,user_id", ignoreDuplicates: true });
  if (shareErr) throw shareErr;

  console.log(`Seeded ${DEMO_USERS.length} users, ${SEED_DOCS.length} starter documents, and ${SEED_SHARES.length} shares.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
