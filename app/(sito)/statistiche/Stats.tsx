import type { StatsData } from "@/app/lib/site";
import { Matrix } from "../Matrix";
import { SeasonPicker } from "../SeasonPicker";
import { Comune, Head } from "../ui";

/** The address of the statistics for a season id or "tutte": the active season's is the plain one. */
const link = (active: number | null) => (key: string) =>
  key === String(active) ? "/statistiche" : `/statistiche/${key}`;

/** The league's matrix for the chosen season, or for every season together. */
export function Stats({ choice, matrix }: StatsData) {
  const season = choice.seasons.find((s) => s.id === choice.selected);
  const scope = season ? season.name : "tutte le stagioni";
  const of = !season
    ? "di tutte le stagioni"
    : season.id === choice.active
      ? "di questa stagione"
      : `della stagione ${season.name}`;

  return (
    <div className="rg-stack">
      {/* A full-width panel: the matrix needs the room more than the heading does. */}
      <section className="rg-panel">
        <Head
          as="h1"
          big
          label="statistiche"
          title="La matrice della lega"
          aside={`La matrice dei risultati ${of}, archetipo contro archetipo.`}
        />
        <div className="mt-6">
          <SeasonPicker choice={choice} href={link(choice.active)} />
        </div>
        <div className="mt-6">
          {matrix && matrix.cells.length > 0 ? (
            <Matrix
              rows={matrix.archetypes}
              columns={matrix.archetypes}
              cells={matrix.cells}
              mirror
              label={`Matrice dei matchup, ${scope}`}
            />
          ) : (
            <div className="grid items-center gap-6 sm:grid-cols-[auto_1fr]">
              <Comune pose="lost" className="h-[110px] w-[110px]" />
              <Head title="Ancora nessun matchup." aside="Compaiono quando ci sono tappe con i mazzi dei giocatori." />
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
