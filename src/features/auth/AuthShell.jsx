import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Icon } from "@/components/ui";
import { AcopsMark } from "@/components/common/AcopsMark";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { PreferenceControls } from "@/layouts/shell/PreferenceControls";
import { useAuthIntro } from "@/motion/useAuthIntro";
import nuLogo from "@/assets/nu-logo.png";
import nuCampus from "@/assets/nu-campus.jpg";

const FEATURES = [
  { icon: "calendar_month", key: "feature1" },
  { icon: "trending_up", key: "feature2" },
  { icon: "group", key: "feature3" },
];

/** The sign-in page layout (campus panel on one side, the form on the other), shared by
 * the sign-in and advisor signup pages. */
export function AuthShell({ title, subtitle, children }) {
  const { t } = useTranslation(["auth", "common"]);
  useDocumentTitle(`${t("branding.acops")} - ${title}`);
  const scope = useRef(null);
  useAuthIntro(scope);

  return (
    <div ref={scope} className="min-h-dvh bg-background text-on-background md:grid md:grid-cols-12">
      <aside
        className="relative hidden bg-cover bg-center text-white md:col-span-5 md:flex"
        style={{ backgroundImage: `url(${nuCampus})` }}
      >
        {/* Flat brand-navy scrim so the text reads over the photo */}
        <div className="absolute inset-0 bg-[#001060]/85" aria-hidden="true" />
        <div
          data-intro="brand"
          className="relative flex w-full flex-col justify-between gap-10 p-10 lg:p-12"
        >
          <img
            src={nuLogo}
            alt={t("common:app.university")}
            className="h-10 w-auto self-start object-contain brightness-0 invert"
          />
          <div className="flex flex-col gap-8">
            <div className="flex items-center gap-3">
              <AcopsMark className="size-9 shrink-0" />
              <div>
                <p className="text-display font-medium">{t("branding.acops")}</p>
                <p className="text-body-sm text-white/70">{t("branding.acopsFull")}</p>
              </div>
            </div>
            <p className="max-w-sm text-headline-md">{t("branding.slogan")}</p>
            <ul className="flex flex-col gap-4">
              {FEATURES.map(({ icon, key }) => (
                <li key={key} data-intro="feature" className="flex items-start gap-3">
                  <Icon name={icon} size={20} className="mt-0.5 shrink-0 text-white/70" />
                  <div>
                    <p className="text-body-md font-medium">{t(`branding.${key}Title`)}</p>
                    <p className="text-body-sm text-white/70">{t(`branding.${key}Desc`)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-body-sm text-white/60">{t("branding.version")}</p>
        </div>
      </aside>

      <main
        data-intro="card"
        className="relative flex min-h-dvh flex-col justify-center px-6 py-16 md:col-span-7 md:px-12"
      >
        <PreferenceControls className="absolute end-4 top-4" />
        <div data-intro="panel" className="mx-auto w-full max-w-sm">
          <div className="mb-8">
            <img
              src={nuLogo}
              alt={t("common:app.university")}
              className="mb-6 h-9 w-auto object-contain md:hidden dark:brightness-0 dark:invert"
            />
            <h1 className="font-serif text-headline-lg font-medium text-on-surface">{title}</h1>
            <p className="mt-1 text-body-md text-on-surface-variant">{subtitle}</p>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
