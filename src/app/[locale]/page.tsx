import { getTranslations, setRequestLocale } from "next-intl/server";
import { Server, Music4, ListMusic, Mic, AudioWaveform, PlayCircle } from "lucide-react";
import Hero from "../../components/marketing/Hero";
import ScrollStory, { type StoryChapter } from "../../components/marketing/ScrollStory";
import LiveLyrics from "../../components/marketing/LiveLyrics";
import LyricsLab from "../../components/marketing/LyricsLab";
import PlayerDeck from "../../components/marketing/PlayerDeck";
import StudioEQ from "../../components/marketing/StudioEQ";
import Crate from "../../components/marketing/Crate";
import Showreel from "../../components/marketing/Showreel";
import StoryCarousel from "../../components/marketing/StoryCarousel";
import IntroSection from "../../components/marketing/IntroSection";
import FeatureRow from "../../components/marketing/FeatureRow";
import FeatureGrid from "../../components/marketing/FeatureGrid";
import CTASection from "../../components/marketing/CTASection";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const f = await getTranslations("features");
  const h = await getTranslations("home");

  const STORY: [string, string][] = [
    ["sources", "sources.webp"],
    ["player", "player.webp"],
    ["lyrics", "lyrics.webp"],
    ["karaoke", "recording.webp"],
    ["audioStudio", "recording-studio.webp"],
    ["takePlayback", "take-playback.webp"],
  ];
  const chapters: StoryChapter[] = STORY.map(([key, shot]) => ({
    key,
    eyebrow: f(`${key}.title`),
    title: f(`${key}.featureTitle`),
    description: f(`${key}.featureDesc`),
    bullets: [1, 2, 3, 4].map((b) => f(`${key}.featureB${b}`)),
    screenshot: `${locale}/${shot}`,
    label: f(`${key}.screenshot`),
  }));

  return (
    <>
      <Hero />
      <IntroSection />
      <Showreel />
      <Crate />
      <ScrollStory chapters={chapters} kicker={h("storyKicker")} />
      {/* A pinned stage needs room beside the copy: tablets stack the rows, phones swipe through them. */}
      <StoryCarousel kicker={h("storyKicker")} more={h("ctaSecondary")} labels={chapters.map((c) => c.eyebrow)}>
      <FeatureRow
        index={1}
        eyebrow={f("sources.title")}
        title={f("sources.featureTitle")}
        description={f("sources.featureDesc")}
        bullets={[f("sources.featureB1"), f("sources.featureB2"), f("sources.featureB3"), f("sources.featureB4")]}
        screenshot={`${locale}/sources.webp`}
        screenshotLabel={f("sources.screenshot")}
        icon={Server}
      />
      <FeatureRow
        index={2}
        eyebrow={f("player.title")}
        title={f("player.featureTitle")}
        description={f("player.featureDesc")}
        bullets={[f("player.featureB1"), f("player.featureB2"), f("player.featureB3"), f("player.featureB4")]}
        screenshot={`${locale}/player.webp`}
        screenshotLabel={f("player.screenshot")}
        icon={Music4}
        reverse
      />
      <FeatureRow
        index={3}
        eyebrow={f("lyrics.title")}
        title={f("lyrics.featureTitle")}
        description={f("lyrics.featureDesc")}
        bullets={[f("lyrics.featureB1"), f("lyrics.featureB2"), f("lyrics.featureB3"), f("lyrics.featureB4")]}
        screenshot={`${locale}/lyrics.webp`}
        screenshotLabel={f("lyrics.screenshot")}
        icon={ListMusic}
      />
      <FeatureRow
        index={4}
        eyebrow={f("karaoke.title")}
        title={f("karaoke.featureTitle")}
        description={f("karaoke.featureDesc")}
        bullets={[f("karaoke.featureB1"), f("karaoke.featureB2"), f("karaoke.featureB3"), f("karaoke.featureB4")]}
        screenshot={`${locale}/recording.webp`}
        screenshotLabel={f("karaoke.screenshot")}
        icon={Mic}
        reverse
      />
      <FeatureRow
        index={5}
        eyebrow={f("audioStudio.title")}
        title={f("audioStudio.featureTitle")}
        description={f("audioStudio.featureDesc")}
        bullets={[f("audioStudio.featureB1"), f("audioStudio.featureB2"), f("audioStudio.featureB3"), f("audioStudio.featureB4")]}
        screenshot={`${locale}/recording-studio.webp`}
        screenshotLabel={f("audioStudio.screenshot")}
        icon={AudioWaveform}
      />
      <FeatureRow
        index={6}
        eyebrow={f("takePlayback.title")}
        title={f("takePlayback.featureTitle")}
        description={f("takePlayback.featureDesc")}
        bullets={[f("takePlayback.featureB1"), f("takePlayback.featureB2"), f("takePlayback.featureB3"), f("takePlayback.featureB4")]}
        screenshot={`${locale}/take-playback.webp`}
        screenshotLabel={f("takePlayback.screenshot")}
        icon={PlayCircle}
        reverse
      />
      </StoryCarousel>
      <PlayerDeck />
      <LiveLyrics />
      <LyricsLab />
      <StudioEQ />
      <FeatureGrid />
      <CTASection />
    </>
  );
}
