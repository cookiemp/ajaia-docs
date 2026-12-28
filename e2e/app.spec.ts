import { expect, test } from "@playwright/test";
import { DEMO_USERS } from "../src/lib/demo-users";

const [alice, bob, priya] = DEMO_USERS;

test.describe("Ajaia Docs end-to-end", () => {
  test("switching demo users updates My documents and Shared with me", async ({ page }) => {
    await page.goto("/");

    // Default user is Alice Chen
    await expect(page.getByRole("heading", { name: "Documents", exact: true })).toBeVisible();
    await expect(page.locator("#my-docs-heading").locator("..").locator("..")).toContainText("Q3 Product Launch Brief");
    await expect(page.locator("#my-docs-heading").locator("..").locator("..")).toContainText("Alice Private Scratchpad");
    await expect(page.locator("#shared-docs-heading").locator("..").locator("..")).toContainText("Engineering Onboarding Guide");

    // Switch to Priya Patel
    await page.getByLabel("Active demo account").selectOption(priya.id);
    await expect(page.getByText("Signed in as Priya Patel")).toBeVisible();
    await expect(page.locator("#shared-docs-heading").locator("..").locator("..")).toContainText("Q3 Product Launch Brief");
    await expect(page.locator("#shared-docs-heading").locator("..").locator("..")).toContainText("Viewer");
    await expect(page.locator("body")).not.toContainText("Alice Private Scratchpad");

    // Switch to Bob Morales
    await page.getByLabel("Active demo account").selectOption(bob.id);
    await expect(page.getByText("Signed in as Bob Morales")).toBeVisible();
    await expect(page.locator("#my-docs-heading").locator("..").locator("..")).toContainText("Engineering Onboarding Guide");
    await expect(page.locator("#shared-docs-heading").locator("..").locator("..")).toContainText("Q3 Product Launch Brief");
    await expect(page.locator("#shared-docs-heading").locator("..").locator("..")).toContainText("Editor");

    // Reset back to Alice
    await page.getByLabel("Active demo account").selectOption(alice.id);
    await expect(page.getByText("Signed in as Alice Chen")).toBeVisible();
  });

  test("create, rename, format with rich text, autosave, and persist across reload", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("Active demo account").selectOption(alice.id);
    await expect(page.getByText("Signed in as Alice Chen")).toBeVisible();

    // Create a new document
    await page.getByRole("button", { name: "New document" }).click();
    await page.waitForURL(/\/docs\/[0-9a-f-]+$/);
    const docUrl = page.url();
    const docId = docUrl.split("/").pop()!;

    // Inline rename
    const titleInput = page.getByLabel("Document title");
    await expect(titleInput).toHaveValue("Untitled document");
    await titleInput.fill("E2E Formatting Spec");
    await titleInput.press("Enter");
    await expect(page.getByTestId("save-status")).toHaveText("Saved");

    // Rich-text formatting: Heading 1, Bold, Italic, Underline, Bulleted list
    const editor = page.getByLabel("Document content");
    await editor.click();
    await page.getByRole("button", { name: "Heading 1" }).click();
    await page.keyboard.type("Quarterly Plan");
    await page.keyboard.press("Enter");

    await page.getByRole("button", { name: "Bold" }).click();
    await page.keyboard.type("BoldItem");
    await page.getByRole("button", { name: "Bold" }).click();
    await page.keyboard.type(" ");

    await page.getByRole("button", { name: "Italic" }).click();
    await page.keyboard.type("ItalicItem");
    await page.getByRole("button", { name: "Italic" }).click();
    await page.keyboard.type(" ");

    await page.getByRole("button", { name: "Underline" }).click();
    await page.keyboard.type("UnderlinedItem");
    await page.getByRole("button", { name: "Underline" }).click();
    await page.keyboard.press("Enter");

    await page.getByRole("button", { name: "Bulleted list" }).click();
    await page.keyboard.type("First bullet");

    // Wait for debounced autosave to finish
    await expect(page.getByTestId("save-status")).toHaveText("Saving...", { timeout: 5000 }).catch(() => {});
    await expect(page.getByTestId("save-status")).toHaveText("Saved", { timeout: 10000 });

    // Reload and verify title + rich-text DOM structure persisted
    await page.reload();
    await expect(page.getByLabel("Document title")).toHaveValue("E2E Formatting Spec");
    await expect(editor.locator("h1")).toContainText("Quarterly Plan");
    await expect(editor.locator("strong")).toContainText("BoldItem");
    await expect(editor.locator("em")).toContainText("ItalicItem");
    await expect(editor.locator("u")).toContainText("UnderlinedItem");
    await expect(editor.locator("ul li")).toContainText("First bullet");

    // Clean up test document via API so DB stays tidy
    const delRes = await page.request.delete(`/api/documents/${docId}`);
    expect(delRes.status()).toBe(200);
  });

  test("sharing enforces Viewer read-only in UI and 403 on server, and upgrades to Editor", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("Active demo account").selectOption(alice.id);
    await expect(page.getByText("Signed in as Alice Chen")).toBeVisible();

    // Alice creates a doc and shares it with Bob as Viewer
    await page.getByRole("button", { name: "New document" }).click();
    await page.waitForURL(/\/docs\/[0-9a-f-]+$/);
    const docId = page.url().split("/").pop()!;

    const titleInput = page.getByLabel("Document title");
    await titleInput.fill("Shared Access Test");
    await titleInput.press("Enter");
    await expect(page.getByTestId("save-status")).toHaveText("Saved");

    await page.getByRole("button", { name: "Share", exact: true }).click();
    await page.getByLabel("Person").selectOption(bob.id);
    await page.getByLabel("Role").selectOption("viewer");
    await page.getByRole("button", { name: "Grant access" }).click();
    await expect(page.getByRole("dialog")).toContainText("Bob Morales");
    await page.getByRole("button", { name: "Close share dialog" }).click();

    // Switch to Bob: sees read-only notice, no formatting toolbar, and server rejects PATCH with 403
    await page.getByLabel("Active demo account").selectOption(bob.id);
    await expect(page.getByText("View only.")).toBeVisible();
    await expect(page.getByRole("toolbar", { name: "Formatting toolbar" })).toHaveCount(0);

    const patchAsViewer = await page.request.patch(`/api/documents/${docId}`, {
      data: { content: "<p>hacked</p>", baseVersion: 2 },
    });
    expect(patchAsViewer.status()).toBe(403);

    // Switch back to Alice, upgrade Bob to Editor
    await page.getByLabel("Active demo account").selectOption(alice.id);
    await page.getByRole("button", { name: "Share", exact: true }).click();
    await page.getByLabel("Role for Bob Morales").selectOption("editor");
    await page.getByRole("button", { name: "Close share dialog" }).click();

    // Switch to Bob: toolbar is now visible and he can edit (wait for non-owner header text so switch is complete)
    await page.getByLabel("Active demo account").selectOption(bob.id);
    await expect(page.getByText("Owner: Alice Chen")).toBeVisible();
    await expect(page.getByRole("toolbar", { name: "Formatting toolbar" })).toBeVisible();

    // Switch back to Alice and delete test doc
    await page.getByLabel("Active demo account").selectOption(alice.id);
    await expect(page.getByRole("button", { name: "Share", exact: true })).toBeVisible();
    const delRes = await page.request.delete(`/api/documents/${docId}`);
    expect(delRes.status()).toBe(200);
  });

  test("import .md creates a new editable document and rejects unsupported file types", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("Active demo account").selectOption(alice.id);

    // Reject unsupported file client-side
    const fileInput = page.getByLabel("Import document file");
    await fileInput.setInputFiles({
      name: "image.png",
      mimeType: "image/png",
      buffer: Buffer.from("fake-png"),
    });
    await expect(page.getByText("Unsupported file type. Use .txt, .md, or .docx.")).toBeVisible();

    // Import valid markdown file
    await fileInput.setInputFiles({
      name: "Release Notes.md",
      mimeType: "text/markdown",
      buffer: Buffer.from("# Release Notes\n\nShipped **file import** with validation.\n\n- Supports txt\n- Supports md"),
    });
    await page.waitForURL(/\/docs\/[0-9a-f-]+$/);
    const docId = page.url().split("/").pop()!;

    await expect(page.getByLabel("Document title")).toHaveValue("Release Notes");
    const editor = page.getByLabel("Document content");
    await expect(editor.locator("h1")).toContainText("Release Notes");
    await expect(editor.locator("strong")).toContainText("file import");

    // Clean up imported doc
    const delRes = await page.request.delete(`/api/documents/${docId}`);
    expect(delRes.status()).toBe(200);
  });

  test("captures desktop screenshots and verifies export, zoom control, and filter", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await page.getByLabel("Active demo account").selectOption(alice.id);
    await expect(page.getByText("Q3 Product Launch Brief")).toBeVisible();

    // Verify instant dashboard filter works and clear it before screenshot
    const filter = page.getByLabel("Filter documents");
    await filter.fill("Scratchpad");
    await expect(page.getByText("Alice Private Scratchpad")).toBeVisible();
    await expect(page.getByText("Q3 Product Launch Brief")).toHaveCount(0);
    await filter.fill("");
    await expect(page.getByText("Q3 Product Launch Brief")).toBeVisible();

    await page.screenshot({ path: "../screenshots/01-dashboard.png", fullPage: true });

    await page.getByRole("link", { name: "Q3 Product Launch Brief" }).click();
    await expect(page.getByRole("toolbar", { name: "Formatting toolbar" })).toBeVisible();

    // Verify Zoom control scales document sheet cleanly and resets to 100%
    const zoomSelect = page.getByLabel("Document zoom");
    await expect(zoomSelect).toHaveValue("100");
    await zoomSelect.selectOption("125");
    await expect(page.locator("[data-zoom='125']")).toBeVisible();
    await zoomSelect.selectOption("100");
    await expect(page.locator("[data-zoom='100']")).toBeVisible();

    // Verify Export to Markdown triggers a valid .md file download
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export" }).click();
    await page.getByRole("menuitem", { name: "Download Markdown (.md)" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("Q3-Product-Launch-Brief.md");

    await page.screenshot({ path: "../screenshots/02-editor.png", fullPage: false });

    // Open Share dialog and wait for collaborators list to finish loading (no "Loading..." state)
    await page.getByRole("button", { name: "Share", exact: true }).click();
    await expect(page.getByText("Loading collaborators...")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Remove" })).toHaveCount(2);
    await page.screenshot({ path: "../screenshots/03-share-dialog.png", fullPage: false });
    await page.getByRole("button", { name: "Close share dialog" }).click();

    await page.getByLabel("Active demo account").selectOption(priya.id);
    await expect(page.getByText("View only.")).toBeVisible();
    await page.screenshot({ path: "../screenshots/04-viewer-readonly.png", fullPage: false });

    // Reset back to Alice
    await page.getByLabel("Active demo account").selectOption(alice.id);
  });
});
