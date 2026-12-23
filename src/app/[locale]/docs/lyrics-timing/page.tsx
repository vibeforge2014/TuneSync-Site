import Phrases from "../../../../components/site/Phrases";
import { getTranslations } from "next-intl/server";
import DocsArticle from "../../../../components/docs/DocsArticle";
import Body from "../../../../content/how-it-works/lyrics-timing";
import { enableStaticLocale } from "../../lib";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "docs.principles.lyricsTiming" });
  return { title: t("title"), description: t("lead") };
}

export default async function LyricsTimingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  enableStaticLocale(locale);
  const t = await getTranslations("docs.principles.lyricsTiming");
  return (
    <DocsArticle path="/docs/lyrics-timing">
      <h1><Phrases>{t("title")}</Phrases></h1>
      <p className="text-lg text-[var(--fg-muted)]">{t("lead")}</p>
      <Body zh={locale.startsWith("zh")} />
    </DocsArticle>
  );
}
