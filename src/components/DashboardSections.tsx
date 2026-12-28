"use client";

import Link from "next/link";
import { useState } from "react";
import type { DocumentSummary } from "@/lib/documents";
import { DeleteDocumentButton } from "./DeleteDocumentButton";
import { LocalTime } from "./LocalTime";
import type { UserOption } from "./UserSwitcher";

function DocIcon() {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      className="shrink-0 text-[var(--accent)]"
    >
      <path
        d="M4 2.25h5.25L12.5 5.5v8.25a.75.75 0 0 1-.75.75H4a.75.75 0 0 1-.75-.75V3A.75.75 0 0 1 4 2.25Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path d="M9 2.25V5.75h3.5" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M5.5 8.5h5M5.5 11h3.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

function DocumentTable({
  docs,
  showOwner,
  emptyMessage,
  ownerColorByName,
}: {
  docs: DocumentSummary[];
  showOwner: boolean;
  emptyMessage: string;
  ownerColorByName: Map<string, string>;
}) {
  if (docs.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-8 text-center text-sm text-[var(--text-muted)]">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-[var(--border)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]">
            <th className="px-4 py-2.5 font-medium">Title</th>
            {showOwner && <th className="px-4 py-2.5 font-medium">Owner</th>}
            {showOwner && <th className="px-4 py-2.5 font-medium">Access</th>}
            <th className="px-4 py-2.5 text-right font-medium">Last updated</th>
            {!showOwner && <th className="px-4 py-2.5 text-right font-medium">Actions</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border)]">
          {docs.map((doc) => {
            const ownerColor = ownerColorByName.get(doc.ownerName) ?? "#64748b";
            return (
              <tr key={doc.id} className="group transition-colors hover:bg-[var(--bg-canvas)]">
                <td className="px-4 py-3">
                  <Link
                    href={`/docs/${doc.id}`}
                    className="inline-flex items-center gap-2.5 font-medium text-[var(--text-primary)] group-hover:text-[var(--accent)]"
                  >
                    <DocIcon />
                    <span>{doc.title}</span>
                  </Link>
                </td>
                {showOwner && (
                  <td className="px-4 py-3 text-[var(--text-secondary)]">
                    <span className="inline-flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-white"
                        style={{ backgroundColor: ownerColor }}
                      >
                        {doc.ownerName.slice(0, 1)}
                      </span>
                      {doc.ownerName}
                    </span>
                  </td>
                )}
                {showOwner && (
                  <td className="px-4 py-3">
                    <span
                      className={
                        doc.role === "editor"
                          ? "inline-block rounded px-2 py-0.5 text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent)]"
                          : "inline-block rounded px-2 py-0.5 text-xs font-medium bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                      }
                    >
                      {doc.role === "editor" ? "Editor" : "Viewer"}
                    </span>
                  </td>
                )}
                <td className="px-4 py-3 text-right text-[var(--text-muted)] tabular-nums">
                  <LocalTime iso={doc.updatedAt} />
                </td>
                {!showOwner && (
                  <td className="px-4 py-3 text-right">
                    <DeleteDocumentButton docId={doc.id} docTitle={doc.title} />
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function DashboardSections({
  mine,
  sharedWithMe,
  currentUserName,
  users,
}: {
  mine: DocumentSummary[];
  sharedWithMe: DocumentSummary[];
  currentUserName: string;
  users: UserOption[];
}) {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();

  const filteredMine = needle ? mine.filter((d) => d.title.toLowerCase().includes(needle)) : mine;
  const filteredShared = needle
    ? sharedWithMe.filter(
        (d) => d.title.toLowerCase().includes(needle) || d.ownerName.toLowerCase().includes(needle),
      )
    : sharedWithMe;

  const ownerColorByName = new Map(users.map((u) => [u.name, u.avatar_color]));

  return (
    <>
      <div className="mb-6">
        <label htmlFor="doc-filter" className="sr-only">
          Filter documents
        </label>
        <div className="relative max-w-sm">
          <svg
            aria-hidden="true"
            width="15"
            height="15"
            viewBox="0 0 16 16"
            fill="none"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
          >
            <circle cx="7.25" cy="7.25" r="4.75" stroke="currentColor" strokeWidth="1.5" />
            <path d="M10.75 10.75 14 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <input
            id="doc-filter"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter documents..."
            className="w-full rounded-md border border-[var(--border)] bg-[var(--bg-surface)] py-1.5 pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>
      </div>

      <section aria-labelledby="my-docs-heading" className="mb-10">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 id="my-docs-heading" className="text-base font-semibold text-[var(--text-primary)]">
            My documents
          </h2>
          <span className="text-sm text-[var(--text-muted)] tabular-nums">{filteredMine.length}</span>
        </div>
        <DocumentTable
          docs={filteredMine}
          showOwner={false}
          ownerColorByName={ownerColorByName}
          emptyMessage={
            needle
              ? `No owned documents matching "${query.trim()}".`
              : "You have not created any documents yet. Create one above to get started."
          }
        />
      </section>

      <section aria-labelledby="shared-docs-heading">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 id="shared-docs-heading" className="text-base font-semibold text-[var(--text-primary)]">
            Shared with me
          </h2>
          <span className="text-sm text-[var(--text-muted)] tabular-nums">{filteredShared.length}</span>
        </div>
        <DocumentTable
          docs={filteredShared}
          showOwner={true}
          ownerColorByName={ownerColorByName}
          emptyMessage={
            needle
              ? `No shared documents matching "${query.trim()}".`
              : `No documents have been shared with ${currentUserName} yet.`
          }
        />
      </section>
    </>
  );
}
