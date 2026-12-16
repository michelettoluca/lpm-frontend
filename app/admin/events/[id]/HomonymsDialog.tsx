"use client";

import { useState } from "react";
import type { AdminPlayer, Homonym, Identities } from "@/app/lib/adminTypes";
import { BUTTON, BUTTON_PRIMARY, Dialog, DIALOG_FORM, DialogBody, DialogFooter, displayDate } from "../../dashboardUi";

/** What tells a player apart from a namesake: accounts, tappe, last seen. */
function about(p: AdminPlayer) {
  return [
    p.usernames.length > 0 ? p.usernames.join(", ") : "nessun username",
    p.events_played === 1 ? "1 tappa" : `${p.events_played} tappe`,
    p.last_played_at ? `ultima il ${displayDate(p.last_played_at)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

function Choice({
  name,
  checked,
  disabled,
  title,
  detail,
  onChoose,
}: {
  name: string;
  checked: boolean;
  disabled: boolean;
  title: string;
  detail: string;
  onChoose: () => void;
}) {
  return (
    <label
      className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 transition-colors ${
        checked ? "border-accent bg-accent/[0.06]" : "border-ink/12 hover:bg-ink/[0.03]"
      }`}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        disabled={disabled}
        onChange={onChoose}
        className="mt-1 size-4 shrink-0 accent-[var(--color-accent,#fa1e32)]"
      />
      <span className="min-w-0">
        <span className="block font-medium text-ink">{title}</span>
        <span className="block break-words text-[13px] text-ink/55">{detail}</span>
      </span>
    </label>
  );
}

/**
 * The import stopped on accounts never seen before that carry the name of
 * players we have. Nothing is chosen beforehand: a wrong "same player" gives
 * someone another person's results, so each one is the organiser's call.
 */
export function HomonymsDialog({
  homonyms,
  busy,
  onClose,
  onConfirm,
}: {
  homonyms: Homonym[];
  busy: boolean;
  onClose: () => void;
  onConfirm: (identities: Identities) => void;
}) {
  const [answers, setAnswers] = useState<Identities>({});
  const missing = homonyms.filter((h) => answers[h.registration_id] === undefined).length;
  const same = homonyms.map((h) => answers[h.registration_id]).filter((id) => id > 0);
  const twice = new Set(same).size !== same.length;

  return (
    <Dialog
      title={homonyms.length === 1 ? "È lo stesso giocatore?" : "Sono gli stessi giocatori?"}
      description="L'import è in attesa: non è ancora stato scritto nulla."
      busy={busy}
      onClose={onClose}
    >
      <form
        className={DIALOG_FORM}
        onSubmit={(e) => {
          e.preventDefault();
          if (missing === 0 && !twice && !busy) onConfirm(answers);
        }}
      >
        <DialogBody>
          <p>
            {homonyms.length === 1
              ? "Nel torneo c'è un account Melee nuovo con il nome di un giocatore che abbiamo già."
              : `Nel torneo ci sono ${homonyms.length} account Melee nuovi con il nome di giocatori che abbiamo già.`}{" "}
            Se è la stessa persona, i risultati si sommano ai suoi e l&apos;account resta collegato anche per le prossime
            tappe.
          </p>
          {homonyms.map((h) => {
            const key = String(h.registration_id);
            const choose = (id: number) => setAnswers((prev) => ({ ...prev, [key]: id }));
            return (
              <fieldset key={key} className="space-y-2 border-t border-ink/10 pt-4">
                <legend className="sr-only">
                  {h.name}, {h.username}
                </legend>
                <p aria-hidden="true">
                  <span className="text-[17px] font-semibold text-ink">{h.name}</span>
                  {h.username && <span className="ml-2 text-ink/55">{h.username}</span>}
                </p>
                {h.candidates.map((c) => (
                  <Choice
                    key={c.id}
                    name={key}
                    checked={answers[key] === c.id}
                    disabled={busy}
                    title={`Sì, è ${c.display_name}`}
                    detail={about(c)}
                    onChoose={() => choose(c.id)}
                  />
                ))}
                <Choice
                  name={key}
                  checked={answers[key] === 0}
                  disabled={busy}
                  title="No, è un'altra persona"
                  detail="Avrà un profilo suo in classifica."
                  onChoose={() => choose(0)}
                />
              </fieldset>
            );
          })}
          {twice && (
            <p role="alert" className="text-[13px] font-semibold text-accent">
              Hai indicato lo stesso giocatore per due account: nello stesso torneo non è possibile.
            </p>
          )}
        </DialogBody>
        <DialogFooter>
          <button type="button" className={BUTTON} onClick={onClose} disabled={busy}>
            Annulla
          </button>
          <button type="submit" className={BUTTON_PRIMARY} disabled={busy || missing > 0 || twice}>
            {busy ? "Importo da melee.gg…" : "Conferma e importa"}
          </button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
