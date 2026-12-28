"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { checkImportFile, IMPORT_ACCEPT } from "@/lib/validation";

export function ImportDocumentButton() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(file: File | undefined) {
    if (!file) return;
    setError(null);

    const check = checkImportFile({ name: file.name, size: file.size });
    if (!check.ok) {
      setError(check.error);
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    setImporting(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/documents/import", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(body?.error ?? "Could not import file.");
        return;
      }
      const { id } = (await res.json()) as { id: string };
      router.push(`/docs/${id}`);
    } catch {
      setError("Network error while importing file.");
    } finally {
      setImporting(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept={IMPORT_ACCEPT}
          aria-label="Import document file"
          className="sr-only"
          onChange={(e) => void handleFileChange(e.target.files?.[0])}
        />
        <button
          type="button"
          disabled={importing}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-60"
        >
          <svg aria-hidden="true" width="15" height="15" viewBox="0 0 16 16" fill="none">
            <path
              d="M8 10.5V2.75m0 0L4.75 6M8 2.75 11.25 6M2.75 11.5v1.25a.5.5 0 0 0 .5.5h9.5a.5.5 0 0 0 .5-.5V11.5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          {importing ? "Importing..." : "Import file"}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-xs text-[var(--danger)]">
          {error}
        </p>
      )}
    </div>
  );
}
