"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useCallback, useEffect, useRef, useState } from "react";
import type { DocumentDetail } from "@/lib/documents";
import { htmlToMarkdown, safeMarkdownFilename } from "@/lib/exporter";
import { can } from "@/lib/permissions";

type SaveState =
  | { kind: "saved"; savedAt: string }
  | { kind: "dirty" }
  | { kind: "saving" }
  | { kind: "error"; message: string }
  | { kind: "conflict" };

const ZOOM_LEVELS = [75, 90, 100, 125, 150] as const;
type ZoomLevel = (typeof ZOOM_LEVELS)[number];

const AUTOSAVE_MS = 700;

function countTextStats(text: string): { words: number; chars: number } {
  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  return { words, chars: trimmed.length };
}

export function DocumentEditor({
  doc,
  actionsSlot,
}: {
  doc: DocumentDetail;
  actionsSlot?: React.ReactNode;
}) {
  const canEdit = can(doc.role, "edit");
  const canRename = can(doc.role, "rename");

  const [title, setTitle] = useState(doc.title);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>({ kind: "saved", savedAt: doc.updatedAt });
  const [zoom, setZoom] = useState<ZoomLevel>(100);
  const [exportOpen, setExportOpen] = useState(false);
  const [stats, setStats] = useState(() => countTextStats(doc.content.replace(/<[^>]+>/g, " ")));
  const [, setToolbarTick] = useState(0);

  const versionRef = useRef(doc.version);
  const titleRef = useRef(doc.title);
  const contentRef = useRef(doc.content);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightRef = useRef(false);
  const pendingRef = useRef(false);
  const conflictRef = useRef(false);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  const flushSave = useCallback(async () => {
    if (!canEdit || conflictRef.current) return;
    const trimmed = titleRef.current.trim();
    if (!trimmed) {
      setTitleError("Title can't be empty");
      return;
    }
    setTitleError(null);

    if (inFlightRef.current) {
      pendingRef.current = true;
      return;
    }

    inFlightRef.current = true;
    pendingRef.current = false;
    setSaveState({ kind: "saving" });

    try {
      const res = await fetch(`/api/documents/${doc.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: trimmed,
          content: contentRef.current,
          baseVersion: versionRef.current,
        }),
      });

      if (res.status === 409) {
        conflictRef.current = true;
        pendingRef.current = false;
        setSaveState({ kind: "conflict" });
        return;
      }

      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setSaveState({ kind: "error", message: body?.error ?? "Could not save changes." });
        return;
      }

      const data = (await res.json()) as { version: number; updatedAt: string };
      versionRef.current = data.version;
      setSaveState({ kind: "saved", savedAt: data.updatedAt });
    } catch {
      setSaveState({ kind: "error", message: "Network error while saving." });
    } finally {
      inFlightRef.current = false;
      if (pendingRef.current && !conflictRef.current) {
        void flushSave();
      }
    }
  }, [canEdit, doc.id]);

  const scheduleSave = useCallback(() => {
    if (!canEdit || conflictRef.current) return;
    setSaveState({ kind: "dirty" });
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      void flushSave();
    }, AUTOSAVE_MS);
  }, [canEdit, flushSave]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
    ],
    content: doc.content,
    editable: canEdit,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "doc-prose min-h-[600px] focus:outline-none",
        "aria-label": "Document content",
      },
    },
    onUpdate: ({ editor: ed }) => {
      contentRef.current = ed.getHTML();
      setStats(countTextStats(ed.getText()));
      setToolbarTick((t) => t + 1);
      scheduleSave();
    },
    onSelectionUpdate: () => {
      setToolbarTick((t) => t + 1);
    },
  });

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  // Ctrl+S / Cmd+S flushes autosave immediately instead of opening browser Save Page dialog
  useEffect(() => {
    if (!canEdit) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (timerRef.current) {
          clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        void flushSave();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canEdit, flushSave]);

  useEffect(() => {
    if (!canEdit) return;
    const hasUnsaved =
      saveState.kind === "dirty" || saveState.kind === "saving" || saveState.kind === "error";
    if (!hasUnsaved) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [canEdit, saveState.kind]);

  useEffect(() => {
    if (!exportOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExportOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [exportOpen]);

  function handleTitleChange(next: string) {
    setTitle(next);
    titleRef.current = next;
    if (!next.trim()) {
      setTitleError("Title can't be empty");
      return;
    }
    setTitleError(null);
    scheduleSave();
  }

  function handleTitleBlur() {
    if (!canRename) return;
    if (!title.trim()) {
      setTitleError("Title can't be empty");
      return;
    }
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (saveState.kind === "dirty" || saveState.kind === "error") {
      void flushSave();
    }
  }

  function handleDownloadMarkdown() {
    const html = editor ? editor.getHTML() : contentRef.current;
    const md = htmlToMarkdown(html);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = safeMarkdownFilename(titleRef.current);
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setExportOpen(false);
  }

  function handlePrintPdf() {
    setExportOpen(false);
    setTimeout(() => window.print(), 50);
  }

  const isEmpty = stats.chars === 0;

  return (
    <div className="flex flex-1 flex-col">
      {/* Document title & status bar */}
      <div className="no-print sticky top-14 z-10 border-b border-[var(--border)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-6 py-2.5">
          <div className="flex min-w-0 items-center gap-3">
            {canRename ? (
              <div className="min-w-0">
                <label className="sr-only" htmlFor="doc-title-input">
                  Document title
                </label>
                <input
                  id="doc-title-input"
                  type="text"
                  value={title}
                  size={Math.max(16, Math.min(title.length + 2, 42))}
                  maxLength={200}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  onBlur={handleTitleBlur}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.currentTarget.blur();
                    }
                  }}
                  className="max-w-full rounded-md border border-transparent px-2 py-1 text-lg font-semibold tracking-[-0.015em] text-[var(--text-primary)] transition-colors hover:border-[var(--border)] focus:border-[var(--accent)] focus:bg-white focus:outline-none"
                />
                {titleError && (
                  <p role="alert" className="mt-0.5 px-2 text-xs text-[var(--danger)]">
                    {titleError}
                  </p>
                )}
              </div>
            ) : (
              <h1 className="truncate text-lg font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                {title}
              </h1>
            )}

            <SaveStatusBadge canEdit={canEdit} state={saveState} onRetry={() => void flushSave()} />
          </div>

          <div className="flex items-center gap-2">
            {/* Export menu (available to Owner, Editor, and Viewer) */}
            <div ref={exportMenuRef} className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={exportOpen}
                onClick={() => setExportOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none">
                  <path
                    d="M8 2.75v7.75m0 0L4.75 7.25M8 10.5l3.25-3.25M2.75 11.5v1.25a.5.5 0 0 0 .5.5h9.5a.5.5 0 0 0 .5-.5V11.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                Export
              </button>

              {exportOpen && (
                <div
                  role="menu"
                  aria-label="Export options"
                  className="absolute right-0 mt-1.5 w-52 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] py-1 shadow-lg"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleDownloadMarkdown}
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)]"
                  >
                    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 16 16" fill="none" className="text-[var(--text-muted)]">
                      <path
                        d="M3 3.5h10v9H3v-9ZM5 10V6l2 2.25L9 6v4M11.5 6v4m0 0-1.25-1.25M11.5 10l1.25-1.25"
                        stroke="currentColor"
                        strokeWidth="1.3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    Download Markdown (.md)
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handlePrintPdf}
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)]"
                  >
                    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 16 16" fill="none" className="text-[var(--text-muted)]">
                      <path
                        d="M4.5 5.5V2.75h7V5.5M4.5 11H3a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1V10a1 1 0 0 1-1 1h-1.5M4.5 9.25h7v4h-7v-4Z"
                        stroke="currentColor"
                        strokeWidth="1.3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    Print / Save as PDF
                  </button>
                </div>
              )}
            </div>

            {actionsSlot}
          </div>
        </div>

        {/* Formatting toolbar (editors/owners) or View-only notice (viewers) */}
        {canEdit ? (
          <div
            role="toolbar"
            aria-label="Formatting toolbar"
            className="border-t border-[var(--border)] bg-[var(--bg-canvas)]"
          >
            <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-6 py-1.5">
              <div className="flex flex-wrap items-center gap-0.5">
                <ToolbarButton
                  label="Normal text"
                  tooltip="Normal text"
                  active={Boolean(editor?.isActive("paragraph"))}
                  disabled={!editor}
                  onClick={() => editor?.chain().focus().setParagraph().run()}
                >
                  P
                </ToolbarButton>
                <ToolbarButton
                  label="Heading 1"
                  tooltip="Heading 1"
                  active={Boolean(editor?.isActive("heading", { level: 1 }))}
                  disabled={!editor}
                  onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
                >
                  H1
                </ToolbarButton>
                <ToolbarButton
                  label="Heading 2"
                  tooltip="Heading 2"
                  active={Boolean(editor?.isActive("heading", { level: 2 }))}
                  disabled={!editor}
                  onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
                >
                  H2
                </ToolbarButton>
                <ToolbarButton
                  label="Heading 3"
                  tooltip="Heading 3"
                  active={Boolean(editor?.isActive("heading", { level: 3 }))}
                  disabled={!editor}
                  onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
                >
                  H3
                </ToolbarButton>

                <span aria-hidden="true" className="mx-1.5 h-5 w-px bg-[var(--border-strong)]" />

                <ToolbarButton
                  label="Bold"
                  tooltip="Bold (Ctrl+B)"
                  active={Boolean(editor?.isActive("bold"))}
                  disabled={!editor}
                  onClick={() => editor?.chain().focus().toggleBold().run()}
                >
                  <span className="font-bold">B</span>
                </ToolbarButton>
                <ToolbarButton
                  label="Italic"
                  tooltip="Italic (Ctrl+I)"
                  active={Boolean(editor?.isActive("italic"))}
                  disabled={!editor}
                  onClick={() => editor?.chain().focus().toggleItalic().run()}
                >
                  <span className="italic font-serif text-[15px]">I</span>
                </ToolbarButton>
                <ToolbarButton
                  label="Underline"
                  tooltip="Underline (Ctrl+U)"
                  active={Boolean(editor?.isActive("underline"))}
                  disabled={!editor}
                  onClick={() => editor?.chain().focus().toggleUnderline().run()}
                >
                  <span className="underline underline-offset-2">U</span>
                </ToolbarButton>

                <span aria-hidden="true" className="mx-1.5 h-5 w-px bg-[var(--border-strong)]" />

                <ToolbarButton
                  label="Bulleted list"
                  tooltip="Bulleted list"
                  active={Boolean(editor?.isActive("bulletList"))}
                  disabled={!editor}
                  onClick={() => editor?.chain().focus().toggleBulletList().run()}
                >
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <circle cx="3" cy="4.25" r="1.1" fill="currentColor" />
                    <circle cx="3" cy="8" r="1.1" fill="currentColor" />
                    <circle cx="3" cy="11.75" r="1.1" fill="currentColor" />
                    <path d="M6 4.25h7.25M6 8h7.25M6 11.75h7.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                </ToolbarButton>
                <ToolbarButton
                  label="Numbered list"
                  tooltip="Numbered list"
                  active={Boolean(editor?.isActive("orderedList"))}
                  disabled={!editor}
                  onClick={() => editor?.chain().focus().toggleOrderedList().run()}
                >
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path
                      d="M2.5 3.5h1v3M2.5 6.5h2M2.25 9.75c.35-.4 1.35-.4 1.55.1.2.5-.4.95-1.55 1.9h1.85M6.5 4.25h6.75M6.5 8h6.75M6.5 11.75h6.75"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </ToolbarButton>

                <span aria-hidden="true" className="mx-1.5 h-5 w-px bg-[var(--border-strong)]" />

                <ToolbarButton
                  label="Undo"
                  tooltip="Undo (Ctrl+Z)"
                  active={false}
                  disabled={!editor?.can().undo()}
                  onClick={() => editor?.chain().focus().undo().run()}
                >
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path
                      d="M5.5 4.5 2.75 7.25 5.5 10M3 7.25h6.25a3.5 3.5 0 1 1 0 7H7.5"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </ToolbarButton>
                <ToolbarButton
                  label="Redo"
                  tooltip="Redo (Ctrl+Y)"
                  active={false}
                  disabled={!editor?.can().redo()}
                  onClick={() => editor?.chain().focus().redo().run()}
                >
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path
                      d="M10.5 4.5 13.25 7.25 10.5 10M13 7.25H6.75a3.5 3.5 0 1 0 0 7H8.5"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </ToolbarButton>
              </div>

              <ZoomSelect value={zoom} onChange={setZoom} />
            </div>
          </div>
        ) : (
          <div className="border-t border-[var(--border)] bg-[var(--bg-subtle)]">
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-2 text-sm text-[var(--text-secondary)]">
              <span>
                View only. Shared by <strong className="font-medium text-[var(--text-primary)]">{doc.ownerName}</strong>.
              </span>
              <ZoomSelect value={zoom} onChange={setZoom} />
            </div>
          </div>
        )}
      </div>

      {/* Conflict banner */}
      {saveState.kind === "conflict" && (
        <div role="alert" className="no-print border-b border-amber-300 bg-amber-50">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-2.5 text-sm text-amber-900">
            <span>This document was updated elsewhere. Reload to get the latest version before editing further.</span>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="shrink-0 rounded-md bg-amber-900 px-3 py-1 text-xs font-medium text-white hover:bg-amber-950"
            >
              Reload latest
            </button>
          </div>
        </div>
      )}

      {/* Document page sheet */}
      <main
        className="doc-print-container mx-auto w-full flex-1 px-6 py-8 transition-[max-width] duration-150"
        style={{ maxWidth: `${Math.round((864 * zoom) / 100)}px` }}
      >
        <div
          data-zoom={zoom}
          style={{ "--doc-zoom": zoom / 100 } as React.CSSProperties}
          className="doc-sheet relative rounded-md border border-[var(--border)] bg-[var(--bg-surface)] px-10 py-10 shadow-[0_1px_3px_rgba(15,23,42,0.06)] sm:px-14 sm:py-12"
        >
          {isEmpty && canEdit && (
            <p className="no-print pointer-events-none absolute left-10 top-10 text-base text-[var(--text-muted)] sm:left-14 sm:top-12">
              Start writing, or use the toolbar above to format headings and lists...
            </p>
          )}
          <EditorContent editor={editor} />
        </div>

        <div className="no-print mt-3 flex items-center justify-between px-1 text-xs text-[var(--text-muted)] tabular-nums">
          <span>
            {stats.words} {stats.words === 1 ? "word" : "words"} · {stats.chars}{" "}
            {stats.chars === 1 ? "character" : "characters"}
          </span>
          {canEdit && <span>Autosaves after pause · Ctrl+S to save now</span>}
        </div>
      </main>
    </div>
  );
}

function ZoomSelect({
  value,
  onChange,
}: {
  value: ZoomLevel;
  onChange: (zoom: ZoomLevel) => void;
}) {
  return (
    <div className="inline-flex items-center gap-1.5">
      <label htmlFor="doc-zoom-select" className="sr-only">
        Document zoom
      </label>
      <select
        id="doc-zoom-select"
        aria-label="Document zoom"
        value={value}
        onChange={(e) => onChange(Number(e.target.value) as ZoomLevel)}
        className="rounded-md border border-[var(--border)] bg-[var(--bg-surface)] px-2 py-1 text-xs font-medium text-[var(--text-secondary)] tabular-nums transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
      >
        {ZOOM_LEVELS.map((level) => (
          <option key={level} value={level}>
            {level}%
          </option>
        ))}
      </select>
    </div>
  );
}

function ToolbarButton({
  label,
  tooltip,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  tooltip: string;
  active: boolean;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={tooltip}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={
        active
          ? "inline-flex h-8 min-w-8 items-center justify-center rounded px-2 text-sm font-medium bg-[var(--accent-soft)] text-[var(--accent)] transition-colors"
          : "inline-flex h-8 min-w-8 items-center justify-center rounded px-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] disabled:opacity-35"
      }
    >
      {children}
    </button>
  );
}

function SaveStatusBadge({
  canEdit,
  state,
  onRetry,
}: {
  canEdit: boolean;
  state: SaveState;
  onRetry: () => void;
}) {
  if (!canEdit) {
    return (
      <span className="shrink-0 rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
        Viewer
      </span>
    );
  }

  switch (state.kind) {
    case "saved":
      return (
        <span
          data-testid="save-status"
          className="inline-flex shrink-0 items-center gap-1 text-xs text-[var(--text-muted)]"
        >
          <svg aria-hidden="true" width="13" height="13" viewBox="0 0 16 16" fill="none" className="text-emerald-600">
            <path d="M3.5 8.5 6.5 11.5 12.5 4.75" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Saved
        </span>
      );
    case "dirty":
      return (
        <span data-testid="save-status" className="shrink-0 text-xs text-[var(--text-muted)]">
          Unsaved changes
        </span>
      );
    case "saving":
      return (
        <span data-testid="save-status" className="shrink-0 text-xs text-[var(--accent)]">
          Saving...
        </span>
      );
    case "error":
      return (
        <span
          data-testid="save-status"
          role="alert"
          className="flex shrink-0 items-center gap-2 text-xs text-[var(--danger)]"
        >
          {state.message}
          <button
            type="button"
            onClick={onRetry}
            className="rounded border border-[var(--danger)] px-1.5 py-0.5 font-medium hover:bg-[var(--danger-soft)]"
          >
            Retry
          </button>
        </span>
      );
    case "conflict":
      return (
        <span data-testid="save-status" className="shrink-0 text-xs font-medium text-amber-800">
          Out of date
        </span>
      );
    default: {
      const exhaustive: never = state;
      return exhaustive;
    }
  }
}
