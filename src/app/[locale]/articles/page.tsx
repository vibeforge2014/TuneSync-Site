import { getTranslations } from "next-intl/server";
import { ArrowUpRight } from "lucide-react";
import { Link } from "../../../../i18n/routing";
import { enableStaticLocale } from "../lib";
import { ARTICLES } from "../../../content/articles/registry";
import ArticleGlyph from "../../../components/articles/ArticleGlyph";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "articles" });
  return { title: t("index.title"), description: t("index.lead") };
}

export default async function ArticlesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  enableStaticLocale(locale);
  const t = await getTranslations("articles");
  const fmt = new Intl.DateTimeFormat(locale, { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

  return (
    <>
      <section className="page-hero">
        <div className="container-page page-hero-inner">
          <div>
            <span className="section-kicker">{t("index.kicker")}</span>
            <h1 className="page-title">{t("index.title")}</h1>
          </div>
          <p className="page-lead">{t("index.lead")}</p>
        </div>
      </section>

      <section className="container-page articles-list">
        {ARTICLES.map((a, i) => (
          <Link key={a.slug} href={`/articles/${a.slug}`} className="article-card" data-slug={a.slug}>
            <span className="article-card-glyph" aria-hidden><ArticleGlyph slug={a.slug} /></span>
            <span className="article-card-body">
              <span className="article-card-kicker">{String(i + 1).padStart(2, "0")} · {t(`items.${a.slug}.kicker`)}</span>
              <span className="article-card-title">{t(`items.${a.slug}.title`)}</span>
              <span className="article-card-dek">{t(`items.${a.slug}.dek`)}</span>
              <span className="article-card-meta">
                <time dateTime={a.date}>{fmt.format(new Date(a.date))}</time> · {t("minutes", { n: a.minutes })}
              </span>
            </span>
            <ArrowUpRight className="article-card-arrow size-5" aria-hidden />
          </Link>
        ))}
      </section>
    </>
  );
}
