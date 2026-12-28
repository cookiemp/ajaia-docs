import { removeShare } from "@/lib/documents";
import { fromResult } from "@/lib/http";
import { getCurrentUser } from "@/lib/session";

type RouteContext = { params: Promise<{ id: string; userId: string }> };

export async function DELETE(_request: Request, { params }: RouteContext) {
  const [{ id, userId }, currentUser] = await Promise.all([params, getCurrentUser()]);
  const result = await removeShare(currentUser.id, id, userId);
  return fromResult(result);
}
