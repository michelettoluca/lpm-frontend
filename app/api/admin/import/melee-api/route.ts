import { meleeApiImportPath } from "@/app/lib/adminApi";
import { badRequest, proxy } from "@/app/lib/adminRoute";
import type { Identities } from "@/app/lib/adminTypes";

/** Registration id → player id, or 0 for someone new. */
function isIdentities(value: unknown): value is Identities {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.entries(value).every(([k, v]) => /^\d+$/.test(k) && Number.isSafeInteger(v) && v >= 0)
  );
}

/**
 * Import a tappa's results from the Melee tournament it is played as:
 * `{ event_id, identities? }`. A 409 with `homonyms` asks who the new accounts
 * belong to; `identities` is the answer, on a second try.
 */
export async function POST(request: Request) {
  let body: { event_id?: unknown; identities?: unknown };
  try {
    body = await request.json();
  } catch {
    return badRequest({ kind: "bad_request", message: "could not read the request" });
  }

  const eventId = Number(body.event_id);
  if (!Number.isSafeInteger(eventId) || eventId <= 0) {
    return badRequest({ kind: "bad_request", message: "pick an event before importing", field: "event_id" });
  }

  if (body.identities !== undefined && !isIdentities(body.identities)) {
    return badRequest({ kind: "bad_request", message: "invalid identities" });
  }

  return proxy(request, meleeApiImportPath(eventId, body.identities), { method: "POST" });
}
