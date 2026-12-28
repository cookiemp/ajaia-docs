import { describe, expect, it } from "vitest";
import { can, resolveRole, type AccessRole, type Action } from "./permissions";

// Expected matrix written out by hand from the product spec, not derived from the implementation.
const MATRIX: Record<AccessRole, Record<Action, boolean>> = {
  owner: { view: true, edit: true, rename: true, share: true, delete: true },
  editor: { view: true, edit: true, rename: true, share: false, delete: false },
  viewer: { view: true, edit: false, rename: false, share: false, delete: false },
};

describe("can()", () => {
  for (const [role, actions] of Object.entries(MATRIX)) {
    for (const [action, expected] of Object.entries(actions)) {
      it(`${role} ${expected ? "can" : "cannot"} ${action}`, () => {
        expect(can(role as AccessRole, action as Action)).toBe(expected);
      });
    }
  }

  it("denies every action when the user has no access", () => {
    for (const action of ["view", "edit", "rename", "share", "delete"] as const) {
      expect(can(null, action)).toBe(false);
    }
  });
});

describe("resolveRole()", () => {
  it("treats the owner as owner even if a share row exists", () => {
    expect(resolveRole({ userId: "a", ownerId: "a", shareRole: "viewer" })).toBe("owner");
  });
  it("uses the share role for non-owners", () => {
    expect(resolveRole({ userId: "b", ownerId: "a", shareRole: "editor" })).toBe("editor");
  });
  it("returns null for strangers", () => {
    expect(resolveRole({ userId: "c", ownerId: "a", shareRole: null })).toBeNull();
  });
});
