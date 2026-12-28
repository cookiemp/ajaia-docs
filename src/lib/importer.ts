import mammoth from "mammoth";
import { marked } from "marked";
import { sanitizeDocumentHtml } from "./sanitize";
import { checkImportFile, MAX_CONTENT_CHARS } from "./validation";

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function titleFromFilename(name: string): string {
  const dot = name.lastIndexOf(".");
  const base = (dot > 0 ? name.slice(0, dot) : name).trim().slice(0, 200);
  return base || "Imported document";
}

function txtToHtml(text: string): string {
  const blocks = text
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);
  if (blocks.length === 0) return "<p></p>";
  return blocks.map((block) => `<p>${escapeHtml(block).replace(/\n/g, "<br />")}</p>`).join("");
}

export async function importFileToDocument(input: {
  name: string;
  buffer: Buffer;
}): Promise<{ title: string; content: string }> {
  const check = checkImportFile({ name: input.name, size: input.buffer.byteLength });
  if (!check.ok) {
    throw new Error(check.error);
  }

  let rawHtml: string;
  switch (check.extension) {
    case ".txt": {
      rawHtml = txtToHtml(input.buffer.toString("utf8"));
      break;
    }
    case ".md": {
      rawHtml = marked.parse(input.buffer.toString("utf8"), { async: false });
      break;
    }
    case ".docx": {
      const result = await mammoth.convertToHtml({ buffer: input.buffer });
      rawHtml = result.value;
      break;
    }
    default: {
      const exhaustive: never = check.extension;
      throw new Error(`Unsupported extension: ${exhaustive}`);
    }
  }

  const content = sanitizeDocumentHtml(rawHtml);
  if (content.length > MAX_CONTENT_CHARS) {
    throw new Error("Converted document is too large.");
  }

  return {
    title: titleFromFilename(input.name),
    content,
  };
}
