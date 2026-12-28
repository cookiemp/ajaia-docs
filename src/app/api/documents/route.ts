import { NextResponse } from "next/server";
import { z } from "zod";
import { createDocument, listDocuments } from "@/lib/documents";
import { jsonError } from "@/lib/http";
import { getCurrentUser } from "@/lib/session";
import { MAX_CONTENT_CHARS, titleSchema } from "@/lib/validation";

const createSchema = z.object({
  title: titleSchema.optional(),
  content: z.string().max(MAX_CONTENT_CHARS).optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  const docs = await listDocuments(user.id);
  return NextResponse.json(docs);
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  const text = await request.text();
  if (text.trim().length === 0) {
    const id = await createDocument(user.id, {});
    return NextResponse.json({ id }, { status: 201 });
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return jsonError(400, "Invalid JSON body");
  }
  const parsed = createSchema.safeParse(raw);
  if (!parsed.success) {
    return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid request");
  }
  const id = await createDocument(user.id, parsed.data);
  return NextResponse.json({ id }, { status: 201 });
}
