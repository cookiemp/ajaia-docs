import "server-only";
import { cookies } from "next/headers";
import { db } from "./db";
import { DEFAULT_USER_ID, SESSION_COOKIE } from "./demo-users";

export type User = { id: string; name: string; email: string; avatar_color: string };

export async function listUsers(): Promise<User[]> {
  const { data, error } = await db.from("users").select("id, name, email, avatar_color").order("name");
  if (error) throw error;
  return data;
}

export async function findUser(id: string): Promise<User | null> {
  const { data, error } = await db.from("users").select("id, name, email, avatar_color").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

/**
 * Mock auth: the HTTP-only cookie holds a demo user id, validated against the users table.
 * No cookie (first visit) or an unknown id falls back to the default demo user.
 */
export async function getCurrentUser(): Promise<User> {
  const id = (await cookies()).get(SESSION_COOKIE)?.value;
  const user = (id && (await findUser(id))) || (await findUser(DEFAULT_USER_ID));
  if (!user) throw new Error("Demo users are missing. Run `npm run db:seed`.");
  return user;
}
