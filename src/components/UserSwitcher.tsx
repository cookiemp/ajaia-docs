"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export type UserOption = {
  id: string;
  name: string;
  email: string;
  avatar_color: string;
};

export function UserSwitcher({
  currentUser,
  users,
}: {
  currentUser: UserOption;
  users: UserOption[];
}) {
  const router = useRouter();
  const [switching, setSwitching] = useState(false);

  async function handleChange(userId: string) {
    if (userId === currentUser.id) return;
    setSwitching(true);
    try {
      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setSwitching(false);
    }
  }

  return (
    <div className="flex items-center gap-2.5">
      <span
        aria-hidden="true"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white"
        style={{ backgroundColor: currentUser.avatar_color }}
      >
        {currentUser.name.slice(0, 1)}
      </span>
      <label className="sr-only" htmlFor="user-switcher">
        Active demo account
      </label>
      <select
        id="user-switcher"
        aria-label="Active demo account"
        value={currentUser.id}
        disabled={switching}
        onChange={(e) => void handleChange(e.target.value)}
        className="rounded-md border border-[var(--border)] bg-white px-2.5 py-1.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] disabled:opacity-60"
      >
        {users.map((u) => (
          <option key={u.id} value={u.id}>
            {u.name} ({u.email})
          </option>
        ))}
      </select>
    </div>
  );
}
