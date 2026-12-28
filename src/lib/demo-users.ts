/** Seeded demo accounts. Fixed ids so the seed is idempotent and tests can reference them. */
export const DEMO_USERS = [
  { id: "11111111-1111-4111-8111-111111111111", name: "Alice Chen", email: "alice@ajaia.dev", avatar_color: "#2563eb" },
  { id: "22222222-2222-4222-8222-222222222222", name: "Bob Morales", email: "bob@ajaia.dev", avatar_color: "#16a34a" },
  { id: "33333333-3333-4333-8333-333333333333", name: "Priya Patel", email: "priya@ajaia.dev", avatar_color: "#c026d3" },
] as const;

export const DEFAULT_USER_ID = DEMO_USERS[0].id;
export const SESSION_COOKIE = "ajaia_user";
