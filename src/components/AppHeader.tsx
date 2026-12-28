import Link from "next/link";
import { UserSwitcher, type UserOption } from "./UserSwitcher";

export function AppHeader({
  currentUser,
  users,
  rightSlot,
}: {
  currentUser: UserOption;
  users: UserOption[];
  rightSlot?: React.ReactNode;
}) {
  return (
    <header className="no-print sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--bg-surface)]">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-[var(--text-primary)] transition-opacity hover:opacity-80"
        >
          <svg
            aria-hidden="true"
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            className="text-[var(--accent)]"
          >
            <path
              d="M6 3.5h8.5L19 8v12.5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-16a1 1 0 0 1 1-1Z"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path d="M14 3.5V8.5h5" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M8.5 12.5h7M8.5 16h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <span className="text-base font-semibold tracking-[-0.02em]">Ajaia Docs</span>
        </Link>

        <div className="flex items-center gap-3">
          {rightSlot}
          <UserSwitcher currentUser={currentUser} users={users} />
        </div>
      </div>
    </header>
  );
}
