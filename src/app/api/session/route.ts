import { NextResponse } from "next/server";
import { z } from "zod";
import { SESSION_COOKIE } from "@/lib/demo-users";
import { parseBody, jsonError } from "@/lib/http";
import { findUser, getCurrentUser, listUsers } from "@/lib/session";

const switchSchema = z.object({ userId: z.string().uuid() });

export async function GET() {
  const [currentUser, users] = await Promise.all([getCurrentUser(), listUsers()]);
  return NextResponse.json({ currentUser, users });
}

export async function POST(request: Request) {
  const parsed = await parseBody(request, switchSchema);
  if ("response" in parsed) return parsed.response;

  const user = await findUser(parsed.data.userId);
  if (!user) return jsonError(404, "User not found");

  const res = NextResponse.json({ currentUser: user });
  res.cookies.set(SESSION_COOKIE, user.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: request.url.startsWith("https://"),
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}
