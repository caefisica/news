// Fails when a source of the live app has had no successful fetch in a day.
import { absoluteUrl } from "../shared/site";

const SOURCES = absoluteUrl("/api/sources");
const DAY = 86_400;

interface Source {
  name: string;
  last_fetched_at: number | null;
  last_error: string | null;
}

const response = await fetch(SOURCES);
if (!response.ok) throw new Error(`${SOURCES} answered ${response.status}`);
const { sources }: { sources: Source[] } = await response.json();
if (!sources.length) throw new Error(`${SOURCES} lists no sources`);

const limit = Date.now() / 1000 - DAY;
const stale = sources.filter((source) => (source.last_fetched_at ?? 0) < limit);
for (const { name, last_error } of stale) {
  console.error(`::error::${name}: ${last_error ?? "no successful fetch in a day"}`);
}
if (stale.length) process.exit(1);
console.log(`All ${sources.length} sources were fetched in the last day.`);
