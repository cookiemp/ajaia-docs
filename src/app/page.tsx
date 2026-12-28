import { AppHeader } from "@/components/AppHeader";
import { DashboardSections } from "@/components/DashboardSections";
import { ImportDocumentButton } from "@/components/ImportDocumentButton";
import { NewDocumentButton } from "@/components/NewDocumentButton";
import { listDocuments } from "@/lib/documents";
import { getCurrentUser, listUsers } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [currentUser, users] = await Promise.all([getCurrentUser(), listUsers()]);
  const { mine, sharedWithMe } = await listDocuments(currentUser.id);

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader currentUser={currentUser} users={users} />

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-8">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--text-primary)]">Documents</h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Signed in as {currentUser.name}. Switch demo accounts in the header to test sharing permissions.
            </p>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <div className="flex items-center gap-2.5">
              <ImportDocumentButton />
              <NewDocumentButton />
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Import supports .txt, .md, and .docx up to 4 MB.
            </p>
          </div>
        </div>

        <DashboardSections
          mine={mine}
          sharedWithMe={sharedWithMe}
          currentUserName={currentUser.name}
          users={users}
        />
      </main>
    </div>
  );
}
