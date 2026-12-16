"use client";

import { useEffect, useId, useMemo, useState } from "react";
import type { AdminError, AdminPlayer } from "@/app/lib/adminTypes";
import { useAdmin } from "../../AdminShell";
import { ErrorPanel } from "../../ErrorPanel";
import { CONTROL, Field } from "../../fields";
import {
  Badge,
  BUTTON,
  BUTTON_DANGER,
  BUTTON_PRIMARY,
  DetailList,
  Dialog,
  DialogBody,
  DialogFooter,
  displayDate,
  EmptyState,
  notify,
  PageHeader,
  Pagination,
  rowOpens,
  TABLE,
  TD,
  TH,
  usePage,
} from "../../dashboardUi";

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** The same for two people of the same name, whatever the order and the accents. */
const nameKey = (p: AdminPlayer) => (plain(p.display_name).match(/[\p{L}\p{N}]+/gu) ?? []).sort().join(" ");

const tappe = (n: number) => (n === 1 ? "1 tappa" : `${n} tappe`);

const matches = (p: AdminPlayer, q: string) =>
  plain(p.display_name).includes(q) || p.usernames.some((u) => plain(u).includes(q));

type Run = (method: "POST" | "DELETE", query: string, body: object, done: string) => Promise<boolean>;

/** A player's accounts, and the way to bring another profile of theirs into this one. */
function PlayerPanel({
  player,
  players,
  homonyms,
  busy,
  error,
  run,
  onMerge,
  onClose,
}: {
  player: AdminPlayer;
  players: AdminPlayer[];
  homonyms: AdminPlayer[];
  busy: boolean;
  error: AdminError | null;
  run: Run;
  onMerge: (other: AdminPlayer) => void;
  onClose: () => void;
}) {
  const usernameId = useId();
  const searchId = useId();
  const [username, setUsername] = useState("");
  const [q, setQ] = useState("");
  const needle = plain(q.trim());
  const found = needle ? players.filter((p) => p.id !== player.id && matches(p, needle)).slice(0, 8) : homonyms;

  return (
    <Dialog title={player.display_name} busy={busy} onClose={onClose}>
      <DialogBody>
        <DetailList
          items={[
            ["Tappe giocate", player.events_played],
            ["Ultima tappa", player.last_played_at ? displayDate(player.last_played_at) : "—"],
            [
              "Sul sito",
              <a key="site" href={`/giocatori/${player.id}`} target="_blank" rel="noopener" className="hover:underline">
                Profilo ↗
              </a>,
            ],
          ]}
        />

        <section>
          <h3 className="text-[16px] font-semibold text-ink">Username Melee</h3>
          <p className="mt-1 text-[13px] text-ink/55">
            I risultati di tutti questi account contano per questo giocatore. Se ne togli uno, quelli già importati restano.
          </p>
          {player.usernames.length > 0 && (
            <ul className="mt-2 rounded-xl border border-ink/10">
              {player.usernames.map((u) => (
                <li key={u} className="flex min-h-11 items-center justify-between gap-3 border-b border-ink/[0.07] pl-3 last:border-b-0">
                  <span className="min-w-0 truncate text-ink">{u}</span>
                  {player.usernames.length > 1 && (
                    <button
                      type="button"
                      className={BUTTON_DANGER}
                      disabled={busy}
                      aria-label={`Togli ${u}`}
                      onClick={() => void run("DELETE", "usernames", { username: u }, `${u} non è più collegato a ${player.display_name}.`)}
                    >
                      Togli
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <form
            className="mt-3"
            onSubmit={async (e) => {
              e.preventDefault();
              const value = username.trim();
              if (value && (await run("POST", "usernames", { username: value }, `${value} collegato a ${player.display_name}.`)))
                setUsername("");
            }}
          >
            <Field label="Aggiungi un username" htmlFor={usernameId}>
              <div className="flex gap-2">
                <input
                  id={usernameId}
                  className={CONTROL}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  disabled={busy}
                />
                <button type="submit" className={`${BUTTON} h-11`} disabled={busy || !username.trim()}>
                  Aggiungi
                </button>
              </div>
            </Field>
          </form>
        </section>

        <section>
          <h3 className="text-[16px] font-semibold text-ink">Unisci un altro profilo</h3>
          <p className="mt-1 text-[13px] text-ink/55">
            Se la stessa persona compare due volte, cerca l&apos;altro profilo: risultati, mazzi e username passano a questo.
          </p>
          <div className="mt-2">
            <label htmlFor={searchId} className="sr-only">
              Cerca l&apos;altro profilo
            </label>
            <input
              id={searchId}
              className={CONTROL}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Nome o username"
              autoComplete="off"
              disabled={busy}
            />
          </div>
          {found.length > 0 && (
            <ul className="mt-2 rounded-xl border border-ink/10">
              {found.map((p) => (
                <li key={p.id} className="flex min-h-12 items-center justify-between gap-3 border-b border-ink/[0.07] px-3 py-1.5 last:border-b-0">
                  <span className="min-w-0">
                    <span className="block truncate text-ink">{p.display_name}</span>
                    <span className="block truncate text-[13px] text-ink/50">
                      {[...p.usernames, tappe(p.events_played)].join(" · ")}
                    </span>
                  </span>
                  <button type="button" className={BUTTON} disabled={busy} onClick={() => onMerge(p)} aria-label={`Unisci ${p.display_name}`}>
                    Unisci
                  </button>
                </li>
              ))}
            </ul>
          )}
          {needle && found.length === 0 && <p className="mt-2 text-[13px] text-ink/50">Nessun giocatore trovato.</p>}
        </section>

        {error && <ErrorPanel error={error} />}
      </DialogBody>
    </Dialog>
  );
}

/**
 * Giocatori: who is who. A player can go by several Melee usernames, all
 * counted together; two profiles of one person are merged here.
 */
export default function PlayersPage() {
  const { call } = useAdmin();
  const [players, setPlayers] = useState<AdminPlayer[] | null>(null);
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const [merging, setMerging] = useState<AdminPlayer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AdminError | null>(null);
  const [panelError, setPanelError] = useState<AdminError | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await call<AdminPlayer[]>("/api/admin/players");
      if (cancelled) return;
      if (res.ok) setPlayers(res.data);
      else setError(res.error);
    })();
    return () => {
      cancelled = true;
    };
  }, [call]);

  const byName = useMemo(() => {
    const groups = new Map<string, AdminPlayer[]>();
    for (const p of players ?? []) groups.set(nameKey(p), [...(groups.get(nameKey(p)) ?? []), p]);
    return groups;
  }, [players]);
  const namesakes = (p: AdminPlayer) => (byName.get(nameKey(p)) ?? []).filter((o) => o.id !== p.id);

  const needle = plain(q.trim());
  // Namesakes first, side by side: they are what this page is opened for.
  const shown = useMemo(() => {
    const shared = (p: AdminPlayer) => Number((byName.get(nameKey(p)) ?? []).length > 1);
    return (players ?? []).filter((p) => !needle || matches(p, needle)).sort((a, b) => shared(b) - shared(a));
  }, [players, byName, needle]);
  const { rows, pager } = usePage(shown);
  const open = players?.find((p) => p.id === openId) ?? null;

  function show(id: number | null) {
    setPanelError(null);
    setMerging(null);
    setOpenId(id);
  }

  const run: Run = async (method, query, body, done) => {
    if (openId === null) return false;
    setBusy(true);
    setPanelError(null);
    const res = await call<AdminPlayer[]>(`/api/admin/players?id=${openId}&${query}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setBusy(false);
    if (!res.ok) {
      setPanelError(res.error);
      return false;
    }
    setPlayers(res.data);
    notify(done);
    return true;
  };

  return (
    <>
      <PageHeader
        section
        title="Giocatori"
        meta="Ogni giocatore può avere più username Melee: i risultati si sommano da soli."
      />

      {error && (
        <div className="mb-6">
          <ErrorPanel error={error} />
        </div>
      )}

      <input
        type="search"
        className={`${CONTROL} mb-4 max-w-sm`}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Cerca per nome o username"
        aria-label="Cerca per nome o username"
        autoComplete="off"
      />

      <div className="card overflow-hidden">
        {players === null ? (
          <EmptyState>{error ? "Elenco non disponibile." : "Caricamento…"}</EmptyState>
        ) : shown.length === 0 ? (
          <EmptyState>Nessun giocatore trovato.</EmptyState>
        ) : (
          <>
            <table className={TABLE}>
              <thead>
                <tr>
                  <th className={TH}>Giocatore</th>
                  <th className={`${TH} w-px text-right`}>Tappe</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id} {...rowOpens(() => show(p.id))}>
                    <td className={`${TD} max-w-0 py-2`}>
                      <span className="flex items-center gap-2">
                        <span className="truncate font-medium">{p.display_name}</span>
                        {namesakes(p).length > 0 && <Badge tone="attention">Omonimo</Badge>}
                        {p.usernames.length > 1 && <Badge>{p.usernames.length} username</Badge>}
                      </span>
                      <span className="block truncate text-[13px] text-ink/50">{p.usernames.join(", ") || "Nessun username"}</span>
                    </td>
                    <td className={`${TD} tn text-right`}>{p.events_played}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination {...pager} />
          </>
        )}
      </div>

      {open && !merging && (
        <PlayerPanel
          key={open.id}
          player={open}
          players={players ?? []}
          homonyms={namesakes(open)}
          busy={busy}
          error={panelError}
          run={run}
          onMerge={(other) => {
            setPanelError(null);
            setMerging(other);
          }}
          onClose={() => show(null)}
        />
      )}

      {open && merging && (
        <Dialog title="Unire i due profili?" busy={busy} onClose={() => setMerging(null)}>
          <DialogBody>
            <DetailList
              items={[
                ["Resta", <Side key="kept" player={open} />],
                ["Viene assorbito", <Side key="gone" player={merging} />],
              ]}
            />
            <p>
              Risultati, mazzi e username del secondo passano al primo. I vecchi link al profilo assorbito portano a quello
              che resta.
            </p>
            <p className="font-medium text-ink">L&apos;unione non si può annullare.</p>
            {panelError && <ErrorPanel error={panelError} />}
          </DialogBody>
          <DialogFooter>
            <button type="button" className={BUTTON} disabled={busy} onClick={() => setMerging(null)}>
              Annulla
            </button>
            <button
              type="button"
              className={BUTTON_PRIMARY}
              disabled={busy}
              onClick={async () => {
                if (await run("POST", "merge", { player_id: merging.id }, `${open.display_name}: profili uniti.`)) setMerging(null);
              }}
            >
              {busy ? "Attendi…" : "Unisci"}
            </button>
          </DialogFooter>
        </Dialog>
      )}
    </>
  );
}

function Side({ player }: { player: AdminPlayer }) {
  return (
    <>
      <span className="block font-medium">{player.display_name}</span>
      <span className="block break-words text-[13px] text-ink/55">
        {[...player.usernames, tappe(player.events_played)].join(" · ")}
      </span>
    </>
  );
}
