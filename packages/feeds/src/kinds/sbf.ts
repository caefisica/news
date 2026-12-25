import { deadlineIn, PORTUGUESE } from "../deadline";
import { cleanText, epochSeconds, truncate } from "../text";
import type { Article } from "../types";
import { fetchJson, listFrom } from "./json";

const ADMISSIONS = 456;
const FOR_STUDENTS = /mestrado|doutorado|escola|school|ver[ãa]o|bolsa/iu;
const FOR_DOCTORS = /p[óo]s-?\s?dout|post-?doc|\bPD\b/iu;
// Its schools are a source of their own.
const FROM_SAIFR = /ICTP-SAIFR/iu;

interface Post {
  date_gmt: string;
  title: { rendered: string };
  link: string;
  categories: number[];
  content: { rendered: string };
}

const isForStudents = ({ categories, title }: Post) =>
  !FOR_DOCTORS.test(title.rendered) &&
  !FROM_SAIFR.test(title.rendered) &&
  (categories.includes(ADMISSIONS) || FOR_STUDENTS.test(title.rendered));

function toArticle(post: Post): Article {
  const title = cleanText(post.title.rendered);
  const text = cleanText(post.content.rendered);
  const postedAt = epochSeconds(`${post.date_gmt}Z`);

  return {
    // The society posts the same call again as a reminder, under another id.
    guid: `${title.toLowerCase()} ${post.date_gmt.slice(0, 4)}`,
    title,
    link: post.link,
    description: truncate(text) || null,
    author: null,
    image: null,
    published_at: postedAt,
    deadline: deadlineIn(text, postedAt, PORTUGUESE),
  };
}

function withoutRepeats(articles: Article[]): Article[] {
  const newest = new Map<string, Article>();
  for (const article of articles) {
    if (!newest.has(article.guid)) newest.set(article.guid, article);
  }
  return [...newest.values()];
}

// The source URL is a WordPress posts query of the Sociedade Brasileira de
// Física with its `categories`. Posts come newest first.
export async function fetchSbf(url: string): Promise<Article[]> {
  const query = new URL(url);
  query.searchParams.set("per_page", "50");
  query.searchParams.set("_fields", "date_gmt,title,link,categories,content");

  const posts = listFrom(await fetchJson<Post[]>(query), "La SBF");
  return withoutRepeats(posts.filter(isForStudents).map(toArticle));
}
