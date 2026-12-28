import "server-only";
import { NextResponse } from "next/server";
import type { z } from "zod";
import type { Result } from "./documents";

export function fromResult<T>(result: Result<T>, okStatus = 200) {
  switch (result.kind) {
    case "ok":
      return NextResponse.json(result.value ?? { ok: true }, { status: okStatus });
    case "not_found":
      return jsonError(404, "Document not found");
    case "forbidden":
      return jsonError(403, "You don't have permission to do that");
    case "conflict":
      return NextResponse.json(
        { error: "This document was changed by someone else. Reload to get the latest version.", currentVersion: result.currentVersion },
        { status: 409 },
      );
    case "invalid":
      return jsonError(400, result.message);
    default: {
      const exhaustive: never = result;
      return exhaustive;
    }
  }
}

export function jsonError(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

/** Parses a JSON body against a schema; returns either the data or a ready-made 400 response. */
export async function parseBody<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<{ data: z.infer<S> } | { response: NextResponse }> {
  const raw: unknown = await request.json().catch(() => undefined);
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return { response: jsonError(400, parsed.error.issues[0]?.message ?? "Invalid request") };
  }
  return { data: parsed.data };
}
