import sanitizeHtml from "sanitize-html";

/** Allow only what the editor can produce. Everything else (scripts, handlers, styles, links) is dropped. */
export function sanitizeDocumentHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ["p", "br", "strong", "b", "em", "i", "u", "s", "h1", "h2", "h3", "ul", "ol", "li", "blockquote", "code", "pre", "hr"],
    allowedAttributes: {},
    transformTags: { h4: "h3", h5: "h3", h6: "h3", b: "strong", i: "em" },
  });
}
