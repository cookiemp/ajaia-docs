import "server-only";
import { db } from "./db";
import { can, resolveRole, type AccessRole, type Action, type ShareRole } from "./permissions";
import { sanitizeDocumentHtml } from "./sanitize";

export type DocumentSummary = {
  id: string;
  title: string;
  updatedAt: string;
  role: AccessRole;
  ownerName: string;
};

export type DocumentDetail = {
  id: string;
  title: string;
  content: string;
  version: number;
  updatedAt: string;
  ownerId: string;
  ownerName: string;
  role: AccessRole;
};

export type Share = { userId: string; name: string; role: ShareRole };

/** Every mutation returns one of these; route handlers map them to HTTP status codes. */
export type Result<T> =
  | { kind: "ok"; value: T }
  | { kind: "not_found" }
  | { kind: "forbidden" }
  | { kind: "conflict"; currentVersion: number }
  | { kind: "invalid"; message: string };

const SHARED_DOC_FIELDS =
  "role, document:documents!inner(id, title, updated_at, owner:users!documents_owner_id_fkey!inner(name))";

export async function listDocuments(userId: string) {
  const [owned, shared] = await Promise.all([
    db.from("documents").select("id, title, updated_at").eq("owner_id", userId).order("updated_at", { ascending: false }),
    db.from("document_shares").select(SHARED_DOC_FIELDS).eq("user_id", userId),
  ]);
  if (owned.error) throw owned.error;
  if (shared.error) throw shared.error;

  const mine: DocumentSummary[] = owned.data.map((d) => ({
    id: d.id,
    title: d.title,
    updatedAt: d.updated_at,
    role: "owner",
    ownerName: "me",
  }));
  const sharedWithMe: DocumentSummary[] = shared.data
    .map((s) => {
      const doc = one(s.document);
      const owner = one(doc.owner);
      return {
        id: doc.id,
        title: doc.title,
        updatedAt: doc.updated_at,
        role: s.role as ShareRole,
        ownerName: owner.name,
      };
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return { mine, sharedWithMe };
}

/** Returns null both when the doc doesn't exist and when the user has no access, so ids can't be probed. */
export async function getDocument(userId: string, docId: string): Promise<DocumentDetail | null> {
  if (!isUuid(docId)) return null;
  const { data: doc, error } = await db
    .from("documents")
    .select("id, title, content, version, updated_at, owner_id, owner:users!documents_owner_id_fkey!inner(name)")
    .eq("id", docId)
    .maybeSingle();
  if (error) throw error;
  if (!doc) return null;

  const role = await roleFor(userId, doc.id, doc.owner_id);
  if (!can(role, "view") || role === null) return null;
  return {
    id: doc.id,
    title: doc.title,
    content: doc.content,
    version: doc.version,
    updatedAt: doc.updated_at,
    ownerId: doc.owner_id,
    ownerName: one(doc.owner).name,
    role,
  };
}

export async function createDocument(userId: string, input: { title?: string; content?: string }) {
  const { data, error } = await db
    .from("documents")
    .insert({
      owner_id: userId,
      title: input.title ?? "Untitled document",
      content: sanitizeDocumentHtml(input.content ?? ""),
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

export async function updateDocument(
  userId: string,
  docId: string,
  input: { title?: string; content?: string; baseVersion: number },
): Promise<Result<{ version: number; updatedAt: string }>> {
  const access = await authorize(userId, docId, input.content !== undefined ? "edit" : "rename");
  if (access.kind !== "ok") return access;
  if (input.title !== undefined && !can(access.value, "rename")) return { kind: "forbidden" };

  // Optimistic concurrency: only write if nobody saved since this client loaded `baseVersion`.
  const { data, error } = await db
    .from("documents")
    .update({
      ...(input.title !== undefined && { title: input.title }),
      ...(input.content !== undefined && { content: sanitizeDocumentHtml(input.content) }),
      version: input.baseVersion + 1,
      updated_at: new Date().toISOString(),
    })
    .eq("id", docId)
    .eq("version", input.baseVersion)
    .select("version, updated_at")
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    const { data: current } = await db.from("documents").select("version").eq("id", docId).single();
    return { kind: "conflict", currentVersion: current?.version ?? input.baseVersion };
  }
  return { kind: "ok", value: { version: data.version, updatedAt: data.updated_at } };
}

export async function deleteDocument(userId: string, docId: string): Promise<Result<null>> {
  const access = await authorize(userId, docId, "delete");
  if (access.kind !== "ok") return access;
  const { error } = await db.from("documents").delete().eq("id", docId);
  if (error) throw error;
  return { kind: "ok", value: null };
}

export async function listShares(userId: string, docId: string): Promise<Result<Share[]>> {
  const access = await authorize(userId, docId, "view");
  if (access.kind !== "ok") return access;
  const { data, error } = await db
    .from("document_shares")
    .select("user_id, role, user:users!inner(name)")
    .eq("document_id", docId)
    .order("created_at");
  if (error) throw error;
  return {
    kind: "ok",
    value: data.map((s) => ({ userId: s.user_id, name: one(s.user).name, role: s.role as ShareRole })),
  };
}

export async function upsertShare(
  userId: string,
  docId: string,
  target: { userId: string; role: ShareRole },
): Promise<Result<null>> {
  const access = await authorize(userId, docId, "share");
  if (access.kind !== "ok") return access;
  if (target.userId === userId) return { kind: "invalid", message: "You already own this document." };
  const { error } = await db
    .from("document_shares")
    .upsert({ document_id: docId, user_id: target.userId, role: target.role }, { onConflict: "document_id,user_id" });
  if (error?.code === "23503") return { kind: "invalid", message: "That user doesn't exist." };
  if (error) throw error;
  return { kind: "ok", value: null };
}

export async function removeShare(userId: string, docId: string, targetUserId: string): Promise<Result<null>> {
  if (!isUuid(targetUserId)) return { kind: "invalid", message: "Invalid user id." };
  const access = await authorize(userId, docId, "share");
  if (access.kind !== "ok") return access;
  const { error } = await db.from("document_shares").delete().eq("document_id", docId).eq("user_id", targetUserId);
  if (error) throw error;
  return { kind: "ok", value: null };
}

/** Looks up the caller's role and checks it allows `action`. Unknown docs and no-access both read as not_found. */
async function authorize(userId: string, docId: string, action: Action): Promise<Result<AccessRole>> {
  if (!isUuid(docId)) return { kind: "not_found" };
  const { data: doc, error } = await db.from("documents").select("owner_id").eq("id", docId).maybeSingle();
  if (error) throw error;
  if (!doc) return { kind: "not_found" };
  const role = await roleFor(userId, docId, doc.owner_id);
  if (role === null) return { kind: "not_found" };
  if (!can(role, action)) return { kind: "forbidden" };
  return { kind: "ok", value: role };
}

async function roleFor(userId: string, docId: string, ownerId: string): Promise<AccessRole | null> {
  if (userId === ownerId) return "owner";
  const { data, error } = await db
    .from("document_shares")
    .select("role")
    .eq("document_id", docId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return resolveRole({ userId, ownerId, shareRole: (data?.role as ShareRole | undefined) ?? null });
}

function one<T>(value: T | T[]): T {
  return Array.isArray(value) ? value[0] : value;
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
