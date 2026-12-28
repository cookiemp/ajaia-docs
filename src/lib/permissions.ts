export type ShareRole = "viewer" | "editor";
export type AccessRole = "owner" | ShareRole;
export type Action = "view" | "edit" | "rename" | "share" | "delete";

const ALLOWED: Record<AccessRole, ReadonlySet<Action>> = {
  owner: new Set(["view", "edit", "rename", "share", "delete"]),
  editor: new Set(["view", "edit", "rename"]),
  viewer: new Set(["view"]),
};

/** Single source of truth for what each role may do. `null` = no access. */
export function can(role: AccessRole | null, action: Action): boolean {
  return role !== null && ALLOWED[role].has(action);
}

export function resolveRole(args: {
  userId: string;
  ownerId: string;
  shareRole: ShareRole | null;
}): AccessRole | null {
  if (args.userId === args.ownerId) return "owner";
  return args.shareRole;
}
