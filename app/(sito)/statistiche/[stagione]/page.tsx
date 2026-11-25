import { notFound } from "next/navigation";
import { getStatsData } from "@/app/lib/site";
import { Stats } from "../Stats";
import { SITE, shareMeta } from "@/app/lib/share";

/** None at build time: each season is rendered the first time it is visited, then served from the cache. */
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata(props: PageProps<"/statistiche/[stagione]">) {
  const { stagione } = await props.params;
  const { choice } = await getStatsData(stagione);
  const season = choice.seasons.find((s) => s.id === choice.selected);
  const scope = season ? `la stagione ${season.name}` : "tutte le stagioni";
  return shareMeta(
    `Statistiche · ${SITE}`,
    `I mazzi più giocati e come se la cavano l'uno contro l'altro, ${scope}.`,
    `/statistiche/${stagione}`,
  );
}

/** A past season's matrix, or "tutte" for every season together. */
export default async function SeasonStatsPage(props: PageProps<"/statistiche/[stagione]">) {
  const { stagione } = await props.params;
  const data = await getStatsData(stagione);
  // chooseSeason falls back to the active season; an address that names no season is a 404 instead.
  if (stagione !== "tutte" && !data.choice.seasons.some((s) => String(s.id) === stagione)) notFound();
  return <Stats {...data} />;
}
