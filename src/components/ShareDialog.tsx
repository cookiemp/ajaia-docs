"use client";

import { useCallback, useEffect, useState } from "react";
import type { Share } from "@/lib/documents";
import type { ShareRole } from "@/lib/permissions";
import type { UserOption } from "./UserSwitcher";

export function ShareDialog({
  docId,
  ownerId,
  users,
}: {
  docId: string;
  ownerId: string;
  users: UserOption[];
}) {
  const owner = users.find((u) => u.id === ownerId);
  const usersById = new Map(users.map((u) => [u.id, u]));

  const [open, setOpen] = useState(false);
  const [shares, setShares] = useState<Share[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [selectedRole, setSelectedRole] = useState<ShareRole>("viewer");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sharedIds = new Set(shares.map((s) => s.userId));
  const availableUsers = users.filter((u) => u.id !== ownerId && !sharedIds.has(u.id));
  const effectiveUserId = availableUsers.some((u) => u.id === selectedUserId)
    ? selectedUserId
    : (availableUsers[0]?.id ?? "");

  const loadShares = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/documents/${docId}/shares`);
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(body?.error ?? "Could not load sharing settings.");
        return;
      }
      const data = (await res.json()) as Share[];
      setShares(data);
    } catch {
      setError("Network error while loading shares.");
    } finally {
      setLoading(false);
    }
  }, [docId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  async function handleGrant(e: React.FormEvent) {
    e.preventDefault();
    if (!effectiveUserId) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/documents/${docId}/shares`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId: effectiveUserId, role: selectedRole }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(body?.error ?? "Could not update access.");
        return;
      }
      await loadShares();
    } catch {
      setError("Network error while updating access.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRoleChange(userId: string, role: ShareRole) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/documents/${docId}/shares`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId, role }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(body?.error ?? "Could not change role.");
        return;
      }
      await loadShares();
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(userId: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/documents/${docId}/shares/${userId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(body?.error ?? "Could not remove access.");
        return;
      }
      await loadShares();
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          void loadShares();
        }}
        className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent)] px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-hover)]"
      >
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none">
          <path
            d="M11 5.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM5 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM11 14.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM6.7 9l2.6 2.5M9.3 4.5 6.7 7"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
        Share
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="share-dialog-title"
            className="w-full max-w-md rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] p-6 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 id="share-dialog-title" className="text-base font-semibold text-[var(--text-primary)]">
                Share document
              </h2>
              <button
                type="button"
                aria-label="Close share dialog"
                onClick={() => setOpen(false)}
                className="rounded px-2 py-1 text-sm text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                Close
              </button>
            </div>

            {availableUsers.length > 0 ? (
              <form onSubmit={(e) => void handleGrant(e)} className="mb-5 flex flex-wrap items-end gap-2">
                <div className="min-w-0 flex-1">
                  <label htmlFor="share-user-select" className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Person
                  </label>
                  <select
                    id="share-user-select"
                    value={effectiveUserId}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                    className="w-full rounded-md border border-[var(--border)] bg-white px-2.5 py-1.5 text-sm text-[var(--text-primary)]"
                  >
                    {availableUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="share-role-select" className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Role
                  </label>
                  <select
                    id="share-role-select"
                    value={selectedRole}
                    onChange={(e) => setSelectedRole(e.target.value as ShareRole)}
                    className="rounded-md border border-[var(--border)] bg-white px-2.5 py-1.5 text-sm text-[var(--text-primary)]"
                  >
                    <option value="viewer">Viewer</option>
                    <option value="editor">Editor</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={busy || !effectiveUserId}
                  className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  Grant access
                </button>
              </form>
            ) : (
              !loading && (
                <p className="mb-5 rounded-md bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-secondary)]">
                  All demo users already have access to this document.
                </p>
              )
            )}

            {error && (
              <p role="alert" className="mb-4 rounded-md bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger)]">
                {error}
              </p>
            )}

            <div>
              <h3 className="mb-2 text-xs font-medium text-[var(--text-secondary)]">People with access</h3>
              <ul className="divide-y divide-[var(--border)] rounded-md border border-[var(--border)]">
                {owner && (
                  <li className="flex items-center justify-between gap-2 px-3 py-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white"
                        style={{ backgroundColor: owner.avatar_color }}
                      >
                        {owner.name.slice(0, 1)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[var(--text-primary)]">{owner.name}</p>
                        <p className="truncate text-xs text-[var(--text-muted)]">{owner.email}</p>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-medium text-[var(--text-muted)]">Owner</span>
                  </li>
                )}

                {loading ? (
                  <li className="px-3 py-3 text-sm text-[var(--text-muted)]">Loading collaborators...</li>
                ) : (
                  shares.map((s) => {
                    const user = usersById.get(s.userId);
                    return (
                      <li key={s.userId} className="flex items-center justify-between gap-2 px-3 py-2.5">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            aria-hidden="true"
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white"
                            style={{ backgroundColor: user?.avatar_color ?? "#64748b" }}
                          >
                            {s.name.slice(0, 1)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[var(--text-primary)]">{s.name}</p>
                            {user && <p className="truncate text-xs text-[var(--text-muted)]">{user.email}</p>}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <select
                            aria-label={`Role for ${s.name}`}
                            value={s.role}
                            disabled={busy}
                            onChange={(e) => void handleRoleChange(s.userId, e.target.value as ShareRole)}
                            className="rounded border border-[var(--border)] bg-white px-2 py-1 text-xs text-[var(--text-primary)]"
                          >
                            <option value="viewer">Viewer</option>
                            <option value="editor">Editor</option>
                          </select>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleRemove(s.userId)}
                            className="rounded px-2 py-1 text-xs font-medium text-[var(--danger)] transition-colors hover:bg-[var(--danger-soft)] disabled:opacity-50"
                          >
                            Remove
                          </button>
                        </div>
                      </li>
                    );
                  })
                )}
              </ul>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
