import { useTranslation } from "react-i18next";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { Icon } from "@/components/ui";
import { EASE } from "@/motion/tokens";
import { useLanguage } from "@/hooks/useLanguage";
import { useTheme } from "@/hooks/useTheme";
import { authApi } from "@/services/api/auth";
import { cn } from "@/utils/cn";

// Saves one choice to the signed-in account, so a new browser starts with it. A failed save
// is ignored: the choice already applies here and stays in this browser.
const saveChoice = (preference) => authApi.saveOnboarding(preference).catch(() => {});

/**
 * Language (EN / ع) and light/dark toggles used in the header and public pages.
 * `saveToAccount` (signed-in shell only) also stores each choice on the account.
 */
export function PreferenceControls({ className, saveToAccount = false }) {
  const { t } = useTranslation();
  const { language, toggleLanguage: switchLanguage } = useLanguage();
  const { resolvedTheme, toggleTheme: switchTheme } = useTheme();
  const toggleLanguage = () => {
    switchLanguage();
    if (saveToAccount) saveChoice({ preferred_language: language === "ar" ? "en" : "ar" });
  };
  const toggleTheme = () => {
    switchTheme();
    if (saveToAccount) saveChoice({ preferred_theme: resolvedTheme === "dark" ? "light" : "dark" });
  };

  return (
    <div className={cn("flex items-center gap-1", className)}>
      <button
        type="button"
        onClick={toggleLanguage}
        aria-label={t("preferences.toggleLanguage")}
        title={t("preferences.toggleLanguage")}
        lang={language === "ar" ? "en" : "ar"}
        className="pressable grid h-10 min-w-10 place-items-center rounded-md px-2 text-label-lg font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
      >
        {language === "ar" ? "EN" : "ع"}
      </button>
      {/* The sun/moon swap crossfades with a slight turn and blur so it reads as one icon
          changing state rather than two icons trading places. */}
      <button
        type="button"
        aria-label={t("preferences.toggleTheme")}
        title={t("preferences.toggleTheme")}
        onClick={toggleTheme}
        className="pressable grid size-10 shrink-0 place-items-center overflow-hidden rounded-md text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <m.span
            key={resolvedTheme}
            initial={{ opacity: 0, rotate: -45, scale: 0.7, filter: "blur(2px)" }}
            animate={{ opacity: 1, rotate: 0, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, rotate: 45, scale: 0.7, filter: "blur(2px)" }}
            transition={{ duration: 0.25, ease: EASE.out }}
            className="grid place-items-center"
          >
            <Icon name={resolvedTheme === "dark" ? "light_mode" : "dark_mode"} size={22} />
          </m.span>
        </AnimatePresence>
      </button>
    </div>
  );
}
