import { NextResponse } from "next/server";
import { deleteDocument, getDocument, updateDocument } from "@/lib/documents";
import { fromResult, jsonError, parseBody } from "@/lib/http";
import { getCurrentUser } from "@/lib/session";
import { updateDocumentSchema } from "@/lib/validation";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  const [{ id }, user] = await Promise.all([params, getCurrentUser()]);
  const doc = await getDocument(user.id, id);
  if (!doc) return jsonError(404, "Document not found");
  return NextResponse.json(doc);
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const [{ id }, user, parsed] = await Promise.all([params, getCurrentUser(), parseBody(request, updateDocumentSchema)]);
  if ("response" in parsed) return parsed.response;
  const result = await updateDocument(user.id, id, parsed.data);
  return fromResult(result);
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const [{ id }, user] = await Promise.all([params, getCurrentUser()]);
  const result = await deleteDocument(user.id, id);
  return fromResult(result);
}
