import { describe, expect, it } from "vitest";
import { sanitizeDocumentHtml } from "./sanitize";
import { checkImportFile, updateDocumentSchema, MAX_IMPORT_BYTES } from "./validation";

describe("sanitizeDocumentHtml()", () => {
  it("keeps the formatting the editor supports", () => {
    const html = "<h1>Title</h1><p><strong>b</strong> <em>i</em> <u>u</u></p><ul><li>one</li></ul><ol><li>two</li></ol>";
    expect(sanitizeDocumentHtml(html)).toBe(html);
  });

  it("strips scripts, event handlers and javascript: links", () => {
    const dirty = '<p onclick="alert(1)">hi</p><script>alert(2)</script><img src=x onerror="alert(3)"><a href="javascript:alert(4)">x</a>';
    expect(sanitizeDocumentHtml(dirty)).toBe("<p>hi</p>x");
  });
});

describe("checkImportFile()", () => {
  it("accepts supported types case-insensitively", () => {
    expect(checkImportFile({ name: "Notes.MD", size: 10 })).toEqual({ ok: true, extension: ".md" });
  });
  it("rejects unsupported types", () => {
    expect(checkImportFile({ name: "photo.png", size: 10 }).ok).toBe(false);
    expect(checkImportFile({ name: "noextension", size: 10 }).ok).toBe(false);
  });
  it("rejects empty and oversized files", () => {
    expect(checkImportFile({ name: "a.txt", size: 0 }).ok).toBe(false);
    expect(checkImportFile({ name: "a.txt", size: MAX_IMPORT_BYTES + 1 }).ok).toBe(false);
    expect(checkImportFile({ name: "a.txt", size: MAX_IMPORT_BYTES }).ok).toBe(true);
  });
});

describe("updateDocumentSchema", () => {
  it("rejects blank titles and empty updates", () => {
    expect(updateDocumentSchema.safeParse({ title: "   ", baseVersion: 1 }).success).toBe(false);
    expect(updateDocumentSchema.safeParse({ baseVersion: 1 }).success).toBe(false);
  });
  it("requires a base version for conflict detection", () => {
    expect(updateDocumentSchema.safeParse({ content: "<p>x</p>" }).success).toBe(false);
    expect(updateDocumentSchema.safeParse({ content: "<p>x</p>", baseVersion: 3 }).success).toBe(true);
  });
});
