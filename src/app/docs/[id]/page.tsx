import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { DeleteDocumentButton } from "@/components/DeleteDocumentButton";
import { DocumentEditor } from "@/components/DocumentEditor";
import { ShareDialog } from "@/components/ShareDialog";
import { getDocument } from "@/lib/documents";
import { can } from "@/lib/permissions";
import { getCurrentUser, listUsers } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, currentUser, users] = await Promise.all([params, getCurrentUser(), listUsers()]);
  const doc = await getDocument(currentUser.id, id);

  if (!doc) {
    return (
      <div className="min-h-screen flex flex-col">
        <AppHeader currentUser={currentUser} users={users} />
        <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-6 py-16 text-center">
          <h1 className="text-xl font-semibold text-[var(--text-primary)]">Document unavailable</h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            This document does not exist or is not shared with {currentUser.name}.
          </p>
          <Link
            href="/"
            className="mt-6 rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-hover)]"
          >
            Back to documents
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader
        currentUser={currentUser}
        users={users}
        rightSlot={
          <Link
            href="/"
            className="rounded-md border border-[var(--border)] px-3 py-1.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)]"
          >
            All documents
          </Link>
        }
      />
      <DocumentEditor
        key={`${doc.id}-${currentUser.id}-${doc.role}`}
        doc={doc}
        actionsSlot={
          can(doc.role, "share") ? (
            <>
              <ShareDialog docId={doc.id} ownerId={doc.ownerId} users={users} />
              <DeleteDocumentButton docId={doc.id} docTitle={doc.title} redirectHome />
            </>
          ) : (
            <span className="text-xs text-[var(--text-muted)]">
              Owner: {doc.ownerName}
            </span>
          )
        }
      />
    </div>
  );
}
