/**
 * Pure HTML-to-Markdown converter tailored to the exact tag allowlist
 * produced by Tiptap and permitted by `sanitizeDocumentHtml`.
 */
function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

function inlineToMarkdown(html: string): string {
  let out = html;
  out = out.replace(/<br\s*\/?>/gi, "  \n");
  out = out.replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, (_, inner: string) => `\`${decodeEntities(inner)}\``);
  out = out.replace(/<(?:strong|b)[^>]*>([\s\S]*?)<\/(?:strong|b)>/gi, (_, inner: string) => `**${inlineToMarkdown(inner)}**`);
  out = out.replace(/<(?:em|i)[^>]*>([\s\S]*?)<\/(?:em|i)>/gi, (_, inner: string) => `*${inlineToMarkdown(inner)}*`);
  out = out.replace(/<u[^>]*>([\s\S]*?)<\/u>/gi, (_, inner: string) => `<u>${inlineToMarkdown(inner)}</u>`);
  out = out.replace(/<s[^>]*>([\s\S]*?)<\/s>/gi, (_, inner: string) => `~~${inlineToMarkdown(inner)}~~`);
  out = out.replace(/<(?!\/?u>)[^>]+>/g, "");
  return decodeEntities(out);
}

function listToMarkdown(inner: string, ordered: boolean): string {
  const items: string[] = [];
  const liRegex = /<li[^>]*>([\s\S]*?)<\/li>/gi;
  let match: RegExpExecArray | null;
  let idx = 1;
  while ((match = liRegex.exec(inner)) !== null) {
    const cleaned = match[1].replace(/<\/?p[^>]*>/gi, "").trim();
    const prefix = ordered ? `${idx}. ` : "- ";
    items.push(`${prefix}${inlineToMarkdown(cleaned)}`);
    idx += 1;
  }
  return items.join("\n");
}

export function htmlToMarkdown(html: string): string {
  if (!html.trim()) return "";

  let out = html.trim();

  // Fenced code blocks first so their contents aren't touched by inline rules
  out = out.replace(/<pre[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre>/gi, (_, code: string) => {
    return `\n\n\`\`\`\n${decodeEntities(code).trimEnd()}\n\`\`\`\n\n`;
  });

  out = out.replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, (_, inner: string) => `\n\n# ${inlineToMarkdown(inner).trim()}\n\n`);
  out = out.replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, (_, inner: string) => `\n\n## ${inlineToMarkdown(inner).trim()}\n\n`);
  out = out.replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, (_, inner: string) => `\n\n### ${inlineToMarkdown(inner).trim()}\n\n`);

  out = out.replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, inner: string) => {
    const text = inlineToMarkdown(inner.replace(/<\/?p[^>]*>/gi, "\n")).trim();
    const quoted = text
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => `> ${line}`)
      .join("\n");
    return `\n\n${quoted}\n\n`;
  });

  out = out.replace(/<ul[^>]*>([\s\S]*?)<\/ul>/gi, (_, inner: string) => `\n\n${listToMarkdown(inner, false)}\n\n`);
  out = out.replace(/<ol[^>]*>([\s\S]*?)<\/ol>/gi, (_, inner: string) => `\n\n${listToMarkdown(inner, true)}\n\n`);
  out = out.replace(/<hr\s*\/?>/gi, "\n\n---\n\n");
  out = out.replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, (_, inner: string) => {
    const text = inlineToMarkdown(inner).trim();
    return text ? `\n\n${text}\n\n` : "";
  });

  // Strip any stray tags and normalize blank lines
  out = decodeEntities(out.replace(/<(?!\/?u>)[^>]+>/g, ""));
  return out.replace(/\n{3,}/g, "\n\n").trim() + "\n";
}

export function safeMarkdownFilename(title: string): string {
  const cleaned = title
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "")
    .replace(/\s+/g, "-")
    .slice(0, 120);
  return `${cleaned || "document"}.md`;
}
