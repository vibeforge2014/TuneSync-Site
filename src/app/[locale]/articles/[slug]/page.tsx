import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Link } from "../../../../../i18n/routing";
import { enableStaticLocale } from "../../lib";
import { ARTICLES, findArticle, type ArticleSlug } from "../../../../content/articles/registry";
import DocToc from "../../../../components/docs/DocToc";
import ScrollProgress from "../../../../components/docs/ScrollProgress";
import ArticleGlyph from "../../../../components/articles/ArticleGlyph";
import ScrapingBody from "../../../../content/articles/metadata-scraping";
import SeparationBody from "../../../../content/articles/vocal-separation";
import LyricsBody from "../../../../content/articles/lyrics-timing";

const BODIES: Record<ArticleSlug, (p: { zh: boolean }) => React.ReactNode> = {
  "metadata-scraping": ScrapingBody,
  "vocal-separation": SeparationBody,
  "lyrics-timing": LyricsBody,
};

export function generateStaticParams() {
  return ARTICLES.map((a) => ({ slug: a.slug }));
}

type Params = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: Params) {
  const { locale, slug } = await params;
  if (!findArticle(slug)) return {};
  const t = await getTranslations({ locale, namespace: "articles" });
  return { title: t(`items.${slug}.title`), description: t(`items.${slug}.dek`) };
}

export default async function ArticlePage({ params }: Params) {
  const { locale, slug } = await params;
  enableStaticLocale(locale);
  const found = findArticle(slug);
  if (!found) notFound();
  const { article, next } = found;
  const t = await getTranslations("articles");
  const fmt = new Intl.DateTimeFormat(locale, { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
  const Body = BODIES[article.slug];

  return (
    <>
      <ScrollProgress />
      <div className="container-page article-shell">
        <div className="article-grid">
          <article className="prose-doc article" data-slug={article.slug}>
            <nav className="doc-breadcrumb not-prose mb-10">
              <Link href="/articles" className="article-back">
                <ArrowLeft className="size-3.5" />
                {t("all")}
              </Link>
            </nav>
            <header className="article-head not-prose">
              <span className="article-head-glyph" aria-hidden><ArticleGlyph slug={article.slug} /></span>
              <p className="article-head-kicker">{t(`items.${article.slug}.kicker`)}</p>
              <h1 className="article-title">{t(`items.${article.slug}.title`)}</h1>
              <p className="article-dek">{t(`items.${article.slug}.dek`)}</p>
              <p className="article-meta">
                <time dateTime={article.date}>{fmt.format(new Date(article.date))}</time> · {t("minutes", { n: article.minutes })}
              </p>
            </header>

            <Body zh={locale.startsWith("zh")} />

            <nav className="not-prose article-next">
              <Link href={`/articles/${next.slug}`} className="article-next-link">
                <span className="article-next-label">{t("next")}</span>
                <span className="article-next-title">{t(`items.${next.slug}.title`)}</span>
                <ArrowRight className="size-5" aria-hidden />
              </Link>
            </nav>
          </article>
          <aside className="docs-toc"><DocToc /></aside>
        </div>
      </div>
    </>
  );
}
