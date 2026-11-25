import { getStatsData } from "@/app/lib/site";
import { Stats } from "./Stats";
import { SITE, shareMeta } from "@/app/lib/share";

export const metadata = shareMeta(`Statistiche · ${SITE}`, "I mazzi più giocati e come se la cavano l'uno contro l'altro.", "/statistiche");

/**
 * The current season. The others, and all of them together, are at
 * /statistiche/[stagione]: no choice in the query, so the page is the same
 * for everyone, rendered once and served from the cache.
 */
export default async function StatsPage() {
  return <Stats {...await getStatsData()} />;
}
