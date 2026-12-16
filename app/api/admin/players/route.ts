import { badRequest, proxy } from "@/app/lib/adminRoute";

/**
 * Every player with their Melee usernames; the writes answer with the whole
 * list again.
 *
 *   GET    /api/admin/players                  → GET    /admin/players
 *   POST   /api/admin/players?id=N&merge       → POST   /admin/players/N/merge      { player_id }
 *   POST   /api/admin/players?id=N&usernames   → POST   /admin/players/N/usernames  { username }
 *   DELETE /api/admin/players?id=N&usernames   → DELETE /admin/players/N/usernames  { username }
 */
export async function GET(request: Request) {
  return proxy(request, "/admin/players", { method: "GET" });
}

async function write(request: Request) {
  const params = new URL(request.url).searchParams;
  const id = Number(params.get("id"));
  if (!Number.isSafeInteger(id) || id <= 0) {
    return badRequest({ kind: "bad_request", message: "invalid player id" });
  }
  const action = params.has("usernames") ? "usernames" : request.method === "POST" && params.has("merge") ? "merge" : null;
  if (!action) return badRequest({ kind: "bad_request", message: "unknown player action" });
  let body: string;
  try {
    body = JSON.stringify(await request.json());
  } catch {
    return badRequest({ kind: "bad_request", message: "could not read the request" });
  }
  return proxy(request, `/admin/players/${id}/${action}`, { method: request.method, body, contentType: "application/json" });
}

export const POST = write;
export const DELETE = write;
