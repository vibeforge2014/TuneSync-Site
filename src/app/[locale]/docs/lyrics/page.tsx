import { getTranslations } from "next-intl/server";
import DocsArticle from "../../../../components/docs/DocsArticle";
import { Callout, DeepDive, KeyValueTable, ScreenshotPlaceholder, Step, Steps } from "../../../../components/docs/DocContent";
import { enableStaticLocale } from "../../lib";

export default async function LyricsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  enableStaticLocale(locale);
  const t = await getTranslations("docs.lyrics");
  const tp = await getTranslations("docs.principles");
  const tg = await getTranslations("docsNavGroups");

  return (
    <DocsArticle path="/docs/lyrics">
      <h1>{t("title")}</h1>
      <p className="text-lg text-[var(--fg-muted)]">{t("lead")}</p>
      <ScreenshotPlaceholder
        label={t("shotLyrics")}
        hint={t("shotHint")}
        screenshot={`${locale}/lyrics.webp`}
      />

      <h2>{t("modes.title")}</h2>
      <p>{t("modes.body")}</p>
      <ul>
        <li>{t("modes.synced")}</li>
        <li>{t("modes.line")}</li>
        <li>{t("modes.reading")}</li>
      </ul>

      <h2>{t("onDevice.title")}</h2>
      <p>{t("onDevice.body")}</p>
      <Steps>
        <Step index={1} title={t("onDevice.step1.title")}>
          <p>{t("onDevice.step1.body")}</p>
        </Step>
        <Step index={2} title={t("onDevice.step2.title")}>
          <p>{t("onDevice.step2.body")}</p>
        </Step>
        <Step index={3} title={t("onDevice.step3.title")}>
          <p>{t("onDevice.step3.body")}</p>
        </Step>
      </Steps>
      <Callout variant="success" title={t("onDevice.noteTitle")}>
        <p>{t("onDevice.note")}</p>
      </Callout>
      <DeepDive href="/docs/lyrics-timing" label={tg("principles")} title={tp("lyricsTiming.title")} />

      <h2>{t("wordByWord.title")}</h2>
      <p>{t("wordByWord.body")}</p>

      <h2>{t("generate.title")}</h2>
      <p>{t("generate.body")}</p>
      <Callout variant="info" title={t("confidence.title")}>
        <p>{t("confidence.body")}</p>
      </Callout>

      <h2>{t("extras.title")}</h2>
      <ul>
        <li>{t("extras.interlude")}</li>
        <li>{t("extras.translation")}</li>
      </ul>

      <h2>{t("timing.title")}</h2>
      <p>{t("timing.body")}</p>

      <h2>{t("sources.title")}</h2>
      <p>{t("sources.body")}</p>
      <KeyValueTable
        rows={[
          { k: "LRCLIB", v: t("sources.lrclib") },
          { k: "Genius", v: t("sources.genius") },
          { k: "Musixmatch", v: t("sources.musixmatch") },
          { k: t("sources.sidecar.k"), v: t("sources.sidecar.v") },
          { k: t("sources.webdav.k"), v: t("sources.webdav.v") },
        ]}
      />

      <h2>{t("import.title")}</h2>
      <p>{t("import.body")}</p>

      <h2>{t("tuning.title")}</h2>
      <p>{t("tuning.body")}</p>
      <ul>
        <li>{t("tuning.size")}</li>
        <li>{t("tuning.spacing")}</li>
        <li>{t("tuning.motion")}</li>
      </ul>
    </DocsArticle>
  );
}
