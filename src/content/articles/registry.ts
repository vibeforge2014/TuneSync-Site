/** The articles, newest first. Titles and summaries live in `articles.items.<slug>` in the messages. */
export const ARTICLES = [
  { slug: "lyrics-timing", date: "2026-12-19", minutes: 8 },
  { slug: "vocal-separation", date: "2026-12-19", minutes: 7 },
  { slug: "metadata-scraping", date: "2026-12-19", minutes: 8 },
] as const;

export type ArticleSlug = (typeof ARTICLES)[number]["slug"];

export function findArticle(slug: string) {
  const i = ARTICLES.findIndex((a) => a.slug === slug);
  return i < 0 ? null : { article: ARTICLES[i], next: ARTICLES[(i + 1) % ARTICLES.length] };
}
