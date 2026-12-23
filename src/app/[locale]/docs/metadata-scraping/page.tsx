import Phrases from "../../../../components/site/Phrases";
import { getTranslations } from "next-intl/server";
import DocsArticle from "../../../../components/docs/DocsArticle";
import Body from "../../../../content/how-it-works/metadata-scraping";
import { enableStaticLocale } from "../../lib";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "docs.principles.metadataScraping" });
  return { title: t("title"), description: t("lead") };
}

export default async function MetadataScrapingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  enableStaticLocale(locale);
  const t = await getTranslations("docs.principles.metadataScraping");
  return (
    <DocsArticle path="/docs/metadata-scraping">
      <h1><Phrases>{t("title")}</Phrases></h1>
      <p className="text-lg text-[var(--fg-muted)]">{t("lead")}</p>
      <Body zh={locale.startsWith("zh")} />
    </DocsArticle>
  );
}
