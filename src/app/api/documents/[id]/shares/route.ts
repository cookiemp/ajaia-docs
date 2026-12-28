import { listShares, upsertShare } from "@/lib/documents";
import { fromResult, parseBody } from "@/lib/http";
import { getCurrentUser } from "@/lib/session";
import { shareSchema } from "@/lib/validation";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  const [{ id }, user] = await Promise.all([params, getCurrentUser()]);
  const result = await listShares(user.id, id);
  return fromResult(result);
}

export async function POST(request: Request, { params }: RouteContext) {
  const [{ id }, user, parsed] = await Promise.all([params, getCurrentUser(), parseBody(request, shareSchema)]);
  if ("response" in parsed) return parsed.response;
  const result = await upsertShare(user.id, id, parsed.data);
  return fromResult(result);
}
