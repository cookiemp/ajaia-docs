"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function NewDocumentButton() {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate() {
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/documents", { method: "POST" });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(body?.error ?? "Could not create document.");
        return;
      }
      const { id } = (await res.json()) as { id: string };
      router.push(`/docs/${id}`);
    } catch {
      setError("Network error while creating document.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      {error && (
        <span role="alert" className="text-sm text-[var(--danger)]">
          {error}
        </span>
      )}
      <button
        type="button"
        disabled={creating}
        onClick={() => void handleCreate()}
        className="inline-flex items-center gap-2 rounded-md bg-[var(--accent)] px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
      >
        <svg aria-hidden="true" width="15" height="15" viewBox="0 0 16 16" fill="none">
          <path d="M8 3.25v9.5M3.25 8h9.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        {creating ? "Creating..." : "New document"}
      </button>
    </div>
  );
}
