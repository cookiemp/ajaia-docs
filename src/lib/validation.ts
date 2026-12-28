import { z } from "zod";

/** Shared by client and server. Vercel rejects request bodies over 4.5 MB, so we cap at 4 MB. */
export const MAX_IMPORT_BYTES = 4 * 1024 * 1024;
export const IMPORT_EXTENSIONS = [".txt", ".md", ".docx"] as const;
export type ImportExtension = (typeof IMPORT_EXTENSIONS)[number];
export const IMPORT_ACCEPT = IMPORT_EXTENSIONS.join(",");

/** Max stored HTML per document (keeps PATCH bodies well under platform limits). */
export const MAX_CONTENT_CHARS = 1_000_000;

export const titleSchema = z
  .string()
  .trim()
  .min(1, "Title can't be empty")
  .max(200, "Title must be 200 characters or fewer");

export const updateDocumentSchema = z
  .object({
    title: titleSchema.optional(),
    content: z.string().max(MAX_CONTENT_CHARS, "Document is too large").optional(),
    baseVersion: z.number().int().positive(),
  })
  .refine((v) => v.title !== undefined || v.content !== undefined, {
    message: "Nothing to update",
  });

export const shareSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(["viewer", "editor"]),
});

export type ImportCheck =
  | { ok: true; extension: ImportExtension }
  | { ok: false; error: string };

export function checkImportFile(file: { name: string; size: number }): ImportCheck {
  const dot = file.name.lastIndexOf(".");
  const extension = dot === -1 ? "" : file.name.slice(dot).toLowerCase();
  const match = IMPORT_EXTENSIONS.find((e) => e === extension);
  if (!match) return { ok: false, error: "Unsupported file type. Use .txt, .md, or .docx." };
  if (file.size === 0) return { ok: false, error: "That file is empty." };
  if (file.size > MAX_IMPORT_BYTES) return { ok: false, error: "File is larger than 4 MB." };
  return { ok: true, extension: match };
}
