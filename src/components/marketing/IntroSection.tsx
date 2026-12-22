import { useTranslations } from "next-intl";
import { Link } from "../../../i18n/routing";
import { ArrowUpRight } from "lucide-react";
import GatherScene from "./GatherScene";
import Reveal from "./Reveal";

export default function IntroSection() {
  const t = useTranslations("home");
  return (
    <GatherScene>
      <div className="container-page gather-open">
        <Reveal variant="fade"><span className="section-kicker">The TuneSync idea</span></Reveal>
        <Reveal variant="clip">
          <h2 className="intro-statement">{t("introTitle")}</h2>
        </Reveal>
      </div>
      <div className="container-page gather-close">
        {/* The hero's promise, repeated at the moment it comes true. */}
        <p className="gather-payoff" aria-hidden>
          {t.rich("headline", { lead: () => null, accent: (chunks) => <span className="display-accent">{chunks}</span> })}
        </p>
        <div className="gather-detail">
          <p>{t("introBody")}</p>
          <Link href="/features" className="text-link">
            {t("ctaSecondary")}
            <ArrowUpRight className="size-4" />
          </Link>
        </div>
      </div>
    </GatherScene>
  );
}
