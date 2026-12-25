import { epochSeconds } from "../../text";
import type { Article } from "../../types";
import type { Program } from "./list";

function toArticle({ id, name, host, link, description, opensOn, deadline }: Program): Article {
  return {
    // The call of another year is another article.
    guid: `${id}-${deadline.slice(0, 4)}`,
    title: `${name} · ${host}`,
    link,
    description,
    author: host,
    image: null,
    published_at: epochSeconds(`${opensOn}T12:00:00Z`),
    deadline: epochSeconds(deadline),
  };
}

// The programmes that accept applications at `now`, in epoch seconds.
export function openPrograms(programs: Program[], now: number): Article[] {
  return programs
    .map(toArticle)
    .filter(
      ({ published_at, deadline }) =>
        published_at && published_at <= now && deadline && deadline > now,
    );
}

// The programmes whose next call can be out on `today`, a "2027-01-31" day.
export function programsToRenew(programs: Program[], today: string): Program[] {
  return programs.filter(({ renewOn }) => renewOn <= today);
}
