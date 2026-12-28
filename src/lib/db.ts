import "server-only";
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;

if (!url || !secretKey) {
  throw new Error("Missing SUPABASE_URL or SUPABASE_SECRET_KEY. Copy .env.example to .env.local.");
}

/** Server-only client. Bypasses RLS, so every query must go through the access checks in documents.ts. */
export const db = createClient(url, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
