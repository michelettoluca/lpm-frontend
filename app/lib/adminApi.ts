/**
 * Server-side client for the LPM admin API.
 *
 * The admin key is not stored anywhere: the organiser types it into the page and
 * it arrives here per request, so every function below takes it as an argument.
 *
 * These calls still have to run on the server. The Go API ships no CORS
 * middleware, so a direct cross-origin request from the browser would be
 * blocked at preflight regardless of where the key came from.
 */

import type { AdminAccount, AdminError, AdminSession, Homonym, Identities, ImportField } from "./adminTypes";

// LPM_API_BASE points a local dev server at a local backend.
const BASE = process.env.LPM_API_BASE ?? "https://api.legapaupermilano.it";

export type AdminResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; error: AdminError };

/** The verification failure is the one 500 that is a data problem, not a crash. */
function isVerificationFailure(message: string): boolean {
  return message.includes("computed standings do not match");
}

/**
 * Guess which form field a 400 concerns. The backend returns free text, so this
 * is substring matching and deliberately returns undefined when unsure — an
 * unattributed message still renders at the top of the form.
 */
function fieldForMessage(message: string): ImportField | undefined {
  const m = message.toLowerCase();
  if (m.includes("counted_events")) return "counted_events";
  if (m.includes("event_id")) return "event_id";
  if (m.includes("tournament_id")) return "tournament_id";
  if (m.includes("season_id") || m.includes("season id")) return "season_id";
  if (m.includes("confirm")) return "confirm";
  if (m.includes("played_at") || m.includes("played at")) return "played_at";
  if (m.includes("ended_at")) return "ended_at";
  if (m.includes("started_at")) return "started_at";
  if (m.includes("standings")) return "standings";
  if (m.includes("matches")) return "matches";
  if (m.includes("name")) return "name";
  return undefined;
}

async function readError(res: Response): Promise<{ message: string; homonyms?: Homonym[] }> {
  const text = await res.text();
  try {
    const parsed: unknown = JSON.parse(text);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      typeof (parsed as { error?: unknown }).error === "string"
    ) {
      const { error, homonyms } = parsed as { error: string; homonyms?: Homonym[] };
      return { message: error, homonyms: Array.isArray(homonyms) ? homonyms : undefined };
    }
  } catch {
    // Not JSON — fall through and surface whatever the server sent.
  }
  return { message: text.trim() || `request failed with status ${res.status}` };
}

function classify(status: number, message: string): AdminError {
  if (status === 401) return { kind: "unauthorized", message };
  if (status === 403) return { kind: "forbidden", message };
  if (status === 429) return { kind: "throttled", message };
  if (status === 503) return { kind: "disabled", message };
  if (status === 409) return { kind: "conflict", message };
  if (status === 400) {
    return { kind: "bad_request", message, field: fieldForMessage(message) };
  }
  if (isVerificationFailure(message)) return { kind: "verification", message };
  return { kind: "server", message };
}

/**
 * Send a request to the API, with the admin's session token when there is
 * one. `body` is forwarded untouched, which keeps multipart uploads streaming
 * through without being re-encoded. `forwardedFor` carries the browser's
 * address so the API's per-client limits apply to the right client.
 */
export async function adminFetch<T>(
  path: string,
  token: string | null,
  init: { method: string; body?: BodyInit; contentType?: string; forwardedFor?: string },
): Promise<AdminResult<T>> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (init.contentType) headers["Content-Type"] = init.contentType;
  if (init.forwardedFor) headers["X-Forwarded-For"] = init.forwardedFor;

  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method: init.method,
      headers,
      body: init.body,
      cache: "no-store",
    });
  } catch (cause) {
    return {
      ok: false,
      status: 502,
      error: {
        kind: "network",
        message:
          cause instanceof Error
            ? `could not reach the API: ${cause.message}`
            : "could not reach the API",
      },
    };
  }

  if (!res.ok) {
    const { message, homonyms } = await readError(res);
    return { ok: false, status: res.status, error: { ...classify(res.status, message), homonyms } };
  }

  return { ok: true, status: res.status, data: (await res.json()) as T };
}

/** Email a login code. The API answers the same for unknown addresses. */
export function requestLoginCode(email: string, forwardedFor?: string): Promise<AdminResult<{ sent: boolean }>> {
  return adminFetch("/auth/login-code", null, {
    method: "POST",
    body: JSON.stringify({ email }),
    contentType: "application/json",
    forwardedFor,
  });
}

/** Trade a login code for a session. */
export function verifyLoginCode(
  email: string,
  code: string,
  forwardedFor?: string,
): Promise<AdminResult<AdminSession>> {
  return adminFetch("/auth/verify", null, {
    method: "POST",
    body: JSON.stringify({ email, code }),
    contentType: "application/json",
    forwardedFor,
  });
}

/** Who a session token belongs to, or 401 once it's gone. */
export function currentAdmin(token: string, forwardedFor?: string): Promise<AdminResult<AdminAccount>> {
  return adminFetch("/auth/me", token, { method: "GET", forwardedFor });
}

export function logout(token: string): Promise<AdminResult<{ ok: true }>> {
  return adminFetch("/auth/logout", token, { method: "POST" });
}

/**
 * Import tappa `eventId`'s results from the Melee tournament it is played as.
 * `identities` answers an earlier refusal that listed homonyms.
 */
export function meleeApiImportPath(eventId: number, identities?: Identities): string {
  const answers = identities ? `&identities=${encodeURIComponent(JSON.stringify(identities))}` : "";
  return `/admin/import/melee/api?event_id=${eventId}${answers}`;
}

/** Import every past tappa from the Melee tournament it is played as. */
export const MELEE_SYNC_PATH = "/admin/import/melee/sync";

export function resetPath(includeSeasons: boolean): string {
  return includeSeasons
    ? "/admin/reset?confirm=RESET&include_seasons=true"
    : "/admin/reset?confirm=RESET";
}
