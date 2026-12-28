import { Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import { describe, expect, it } from "vitest";
import { importFileToDocument } from "./importer";

describe("importFileToDocument()", () => {
  it("converts .txt files into escaped paragraphs", async () => {
    const res = await importFileToDocument({
      name: "meeting-notes.txt",
      buffer: Buffer.from("Hello <script>alert(1)</script> world\nSecond line\n\nNext paragraph"),
    });
    expect(res.title).toBe("meeting-notes");
    expect(res.content).not.toContain("<script>");
    expect(res.content).toContain("<p>Hello");
    expect(res.content).toContain("<p>Next paragraph</p>");
  });

  it("converts .md files into sanitized rich HTML", async () => {
    const md = "# Roadmap\n\nThis is **bold** and *italic*.\n\n- Item A\n- Item B\n\n<script>alert(1)</script>";
    const res = await importFileToDocument({
      name: "Q4 Roadmap.md",
      buffer: Buffer.from(md),
    });
    expect(res.title).toBe("Q4 Roadmap");
    expect(res.content).toContain("<h1>Roadmap</h1>");
    expect(res.content).toContain("<strong>bold</strong>");
    expect(res.content).toContain("<em>italic</em>");
    expect(res.content).toContain("<li>Item A</li>");
    expect(res.content).not.toContain("<script>");
  });

  it("converts a real .docx file into rich HTML", async () => {
    const doc = new Document({
      sections: [
        {
          children: [
            new Paragraph({ text: "Design Brief", heading: HeadingLevel.HEADING_1 }),
            new Paragraph({
              children: [new TextRun({ text: "Important point", bold: true }), new TextRun(" in body.")],
            }),
          ],
        },
      ],
    });
    const buffer = await Packer.toBuffer(doc);
    const res = await importFileToDocument({ name: "Design Brief.docx", buffer });
    expect(res.title).toBe("Design Brief");
    expect(res.content).toContain("<h1>Design Brief</h1>");
    expect(res.content).toContain("<strong>Important point</strong>");
    expect(res.content).toContain("in body.");
  });
});
