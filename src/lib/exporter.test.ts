import { describe, expect, it } from "vitest";
import { htmlToMarkdown, safeMarkdownFilename } from "./exporter";

describe("htmlToMarkdown()", () => {
  it("converts headings, inline marks, and lists cleanly", () => {
    const html =
      "<h1>Q3 Plan</h1><p><strong>Alice</strong> and <em>Bob</em> review <u>items</u>.</p><h2>Tasks</h2><ul><li><p>First</p></li><li><p>Second</p></li></ul><ol><li>Step one</li><li>Step two</li></ol>";
    expect(htmlToMarkdown(html)).toBe(
      "# Q3 Plan\n\n**Alice** and *Bob* review <u>items</u>.\n\n## Tasks\n\n- First\n- Second\n\n1. Step one\n2. Step two\n",
    );
  });

  it("handles code blocks, blockquotes, and HTML entities", () => {
    const html = "<blockquote><p>A &amp; B &lt; C</p></blockquote><pre><code>const x = 1 &lt; 2;</code></pre>";
    expect(htmlToMarkdown(html)).toBe("> A & B < C\n\n```\nconst x = 1 < 2;\n```\n");
  });

  it("returns empty string for empty content", () => {
    expect(htmlToMarkdown("")).toBe("");
    expect(htmlToMarkdown("   ")).toBe("");
  });
});

describe("safeMarkdownFilename()", () => {
  it("sanitizes illegal filesystem characters and appends .md", () => {
    expect(safeMarkdownFilename("Q3: Launch / Brief?")).toBe("Q3-Launch-Brief.md");
    expect(safeMarkdownFilename("   ")).toBe("document.md");
  });
});
