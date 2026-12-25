import { XMLParser } from "fast-xml-parser";

import { SourceError } from "../../errors";
import { xmlEntityDecoder } from "./entities";

// The fields of an RSS, RDF or Atom item, as text. A parser makes an article of it.
export interface FeedItem {
  title?: string;
  link?: string;
  guid?: string;
  pubDate?: string;
  published?: string;
  updated?: string;
  author?: string;
  description?: string;
  content?: string;
  categories?: string[];
}

const CDATA_PROPERTY = "__cdata";
const ATTRIBUTE_PREFIX = "@_";

const parserOptions = {
  attributeNamePrefix: ATTRIBUTE_PREFIX,
  cdataPropName: CDATA_PROPERTY,
  ignoreAttributes: false,
  parseAttributeValue: false,
  parseTagValue: false,
  preserveOrder: true,
  processEntities: false,
  trimValues: false,
};

const xmlParser = new XMLParser(parserOptions);

type XmlObject = Record<string, unknown>;

function isXmlObject(value: unknown): value is XmlObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function fieldNode(value: unknown, fieldName: string): XmlObject | undefined {
  if (!Array.isArray(value)) return undefined;

  for (const child of value) {
    if (isXmlObject(child) && Object.hasOwn(child, fieldName)) return child;
  }

  return undefined;
}

function fieldValue(value: unknown, fieldName: string): unknown {
  return fieldNode(value, fieldName)?.[fieldName];
}

function collectText(value: unknown, isCdata = false): string {
  if (typeof value === "string") return isCdata ? value : xmlEntityDecoder.decode(value);
  if (Array.isArray(value)) {
    return value.map((child) => collectText(child, isCdata)).join("");
  }
  if (!isXmlObject(value)) return "";

  return Object.entries(value)
    .filter(([key]) => key !== ":@")
    .map(([key, child]) => collectText(child, isCdata || key === CDATA_PROPERTY))
    .join("");
}

function textValue(value: unknown): string | undefined {
  const text = collectText(value).trim();
  return text === "" ? undefined : text;
}

function textValues(item: unknown[], fieldName: string): string[] | undefined {
  const values = item.flatMap((child) => textValue(fieldValue([child], fieldName)) ?? []);
  return values.length === 0 ? undefined : values;
}

function attributeValue(value: unknown, attribute: string): string | undefined {
  if (!isXmlObject(value)) return undefined;

  const attributes = value[":@"];
  if (!isXmlObject(attributes)) return undefined;

  const valueFromAttribute = attributes[`${ATTRIBUTE_PREFIX}${attribute}`];
  return typeof valueFromAttribute === "string"
    ? xmlEntityDecoder.decode(valueFromAttribute).trim()
    : undefined;
}

function itemFromNode(item: unknown): FeedItem | undefined {
  if (!Array.isArray(item)) return undefined;

  try {
    const linkNode = fieldNode(item, "link");
    const link = textValue(linkNode?.link) ?? attributeValue(linkNode, "href");
    const guid = textValue(fieldValue(item, "guid")) ?? textValue(fieldValue(item, "id")) ?? link;

    const mapped: FeedItem = {
      title: textValue(fieldValue(item, "title")),
      link,
      guid,
      pubDate: textValue(fieldValue(item, "pubDate")),
      // RSS 1.0 (RDF) feeds date their items only with dc:date.
      published: textValue(fieldValue(item, "published")) ?? textValue(fieldValue(item, "dc:date")),
      updated: textValue(fieldValue(item, "updated")),
      author: textValue(fieldValue(item, "author")) ?? textValue(fieldValue(item, "dc:creator")),
      description:
        textValue(fieldValue(item, "description")) ?? textValue(fieldValue(item, "summary")),
      content:
        textValue(fieldValue(item, "content:encoded")) ?? textValue(fieldValue(item, "content")),
      categories: textValues(item, "category"),
    };

    return Object.values(mapped).some((value) => value !== undefined) ? mapped : undefined;
  } catch {
    return undefined;
  }
}

function collectItemNodes(value: unknown, tagName: string, result: unknown[][]): void {
  if (Array.isArray(value)) {
    for (const child of value) collectItemNodes(child, tagName, result);
    return;
  }
  if (!isXmlObject(value)) return;

  for (const [key, child] of Object.entries(value)) {
    if (key === tagName && Array.isArray(child)) {
      result.push(child);
    } else if (key !== ":@") {
      collectItemNodes(child, tagName, result);
    }
  }
}

function rootElement(parsed: unknown): { name: string; value: unknown } | undefined {
  if (!Array.isArray(parsed)) return undefined;

  // Whitespace around processing instructions is parsed as a top-level "#text" node.
  for (const node of parsed) {
    if (!isXmlObject(node)) continue;
    const root = Object.entries(node).find(([key]) => key !== ":@" && !/^[?#]/u.test(key));
    if (root) return { name: root[0], value: root[1] };
  }

  return undefined;
}

function parseDocument(xml: string): unknown[] | undefined {
  try {
    const parsed: unknown = xmlParser.parse(xml);
    return Array.isArray(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

function parseDocumentItems(parsed: unknown[]): FeedItem[] | undefined {
  const root = rootElement(parsed);
  if (!root) return undefined;

  const rootName = root.name.toLowerCase();
  if (rootName !== "rss" && rootName !== "feed" && rootName !== "rdf:rdf") return undefined;

  const tagName = rootName === "feed" ? "entry" : "item";
  const nodes: unknown[][] = [];
  collectItemNodes(root.value, tagName, nodes);
  return nodes.flatMap((node) => {
    const item = itemFromNode(node);
    return item ? [item] : [];
  });
}

export async function fetchFeed(url: string): Promise<FeedItem[]> {
  const res = await fetch(url, {
    headers: { "User-Agent": "caefisica-news-reader/1.0" },
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    throw new SourceError(`La fuente respondió con el código ${res.status}.`);
  }

  const xml = await res.text();

  const parsed = parseDocument(xml);
  if (parsed === undefined) {
    throw new SourceError("La respuesta no es un feed RSS ni Atom.");
  }

  const items = parseDocumentItems(parsed);
  if (items === undefined) {
    throw new SourceError("La respuesta no es un feed RSS ni Atom.");
  }
  return items;
}
