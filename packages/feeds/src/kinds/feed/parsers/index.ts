import type { Article } from "../../../types";
import type { FeedItem } from "../fetch";
import { apsParser } from "./aps";
import { blogspotParser } from "./blogspot";
import { gobpeParser } from "./gobpe";
import { hyperspaceParser } from "./hyperspace";
import { identityParser } from "./identity";
import { physicsworldParser } from "./physicsworld";
import { quantikiParser } from "./quantiki";
import { wordpressParser } from "./wordpress";

export type Parser = (item: FeedItem) => Article;

const parsers: Record<string, Parser> = {
  identity: identityParser,
  aps: apsParser,
  wordpress: wordpressParser,
  blogspot: blogspotParser,
  gobpe: gobpeParser,
  hyperspace: hyperspaceParser,
  physicsworld: physicsworldParser,
  quantiki: quantikiParser,
};

// A key no parser has is a mistake in the sources table, so the source fails
// instead of being read with the wrong rules.
export function parserFor(key: string | null): Parser {
  const parser = parsers[key ?? "identity"];
  if (!parser) {
    throw new Error(`unknown parser "${key}"`);
  }
  return parser;
}
