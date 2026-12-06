import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { AnimatePresence, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { Badge, Button, EmptyState, Icon } from "@/components/ui";
import { useAuth } from "@/hooks/useAuth";
import { EASE } from "@/motion/tokens";
import { cn } from "@/utils/cn";

const PILLAR_ICONS = ["verified_user", "menu_book", "account_tree"];

export default function HelpPage() {
  const { t } = useTranslation(["help", "common"]);
  const { user } = useAuth();
  const reduceMotion = useReducedMotion();
  const role = user?.role || "student";
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedFaqs, setExpandedFaqs] = useState(() => new Set(["1"]));

  const localized = useMemo(() => {
    const pillars = t("pillars", { returnObjects: true });
    const workflow = t("workflow", { returnObjects: true });
    const faqs = t("faqs", { returnObjects: true });
    const roleContent = t(`roles.${role}`, { returnObjects: true });

    return {
      pillars:
        pillars && typeof pillars === "object" && pillars[role]
          ? Object.entries(pillars[role])
          : [],
      workflow:
        workflow && typeof workflow === "object" && workflow[role]
          ? Object.entries(workflow[role]).sort(([a], [b]) => Number(a) - Number(b))
          : [],
      faqs:
        faqs && typeof faqs === "object"
          ? Object.entries(faqs).map(([id, faq]) => ({ id, ...faq }))
          : [],
      roleContent: roleContent && typeof roleContent === "object" ? roleContent : {},
    };
  }, [role, t]);

  const filteredFaqs = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return localized.faqs;
    return localized.faqs.filter(
      ({ question, answer }) =>
        question.toLowerCase().includes(query) || answer.toLowerCase().includes(query),
    );
  }, [localized.faqs, searchQuery]);

  const isAllExpanded =
    filteredFaqs.length > 0 && filteredFaqs.every(({ id }) => expandedFaqs.has(id));

  const toggleFaq = (id) => {
    setExpandedFaqs((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllFaqs = () => {
    setExpandedFaqs(isAllExpanded ? new Set() : new Set(filteredFaqs.map(({ id }) => id)));
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 pb-12 sm:space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/40 pb-4">
        <div className="flex items-center gap-2 text-label-sm font-medium text-on-surface-variant">
          <Icon name="help" size={18} className="text-primary" />
          <span>{localized.roleContent.governance}</span>
        </div>
        <Badge tone="primary">{t(`common:roles.${role}`, { defaultValue: role })}</Badge>
      </div>

      <header>
        <h1 className="font-serif text-headline-lg font-medium tracking-tight text-on-surface sm:text-headline-xl">
          {t("title")}
        </h1>
        <p className="mt-2 text-body-md text-on-surface-variant sm:text-body-lg">
          {localized.roleContent.subtitle || t("defaultSubtitle")}
        </p>
      </header>

      <label className="relative block">
        <Icon
          name="search"
          size={20}
          className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          placeholder={t("searchPlaceholder")}
          aria-label={t("searchPlaceholder")}
          className="h-11 w-full rounded-lg border border-outline-variant/60 bg-surface-container-lowest ps-10 pe-10 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            aria-label={t("clearSearch")}
            className="absolute end-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-on-surface-variant hover:text-on-surface"
          >
            <Icon name="close" size={18} />
          </button>
        )}
      </label>

      <section className="space-y-6 rounded-xl border border-outline-variant/50 bg-surface-container-lowest p-5 shadow-card sm:p-7">
        <div className="rounded-lg border border-outline-variant/40 bg-surface-container-low p-5">
          <div className="flex items-start gap-3">
            <Icon name="verified_user" size={21} className="mt-0.5 shrink-0 text-primary" />
            <div>
              <h2 className="text-label-sm font-medium text-primary">{t("guidingPrinciple")}</h2>
              <p className="mt-2 font-serif text-headline-sm leading-snug text-on-surface">
                {t(`principles.${role}`)}
              </p>
            </div>
          </div>
        </div>

        {localized.pillars.length > 0 && (
          <div className="space-y-4">
            <h2 className="font-serif text-headline-sm font-medium text-on-surface sm:text-headline-md">
              {t("mechanismsTitle")}
            </h2>
            <div className="grid gap-3 md:grid-cols-3">
              {localized.pillars.map(([id, pillar], index) => (
                <article
                  key={id}
                  className="rounded-lg border border-outline-variant/40 bg-surface-container-low/60 p-4"
                >
                  <div className="flex items-center gap-2 text-primary">
                    <Icon name={PILLAR_ICONS[index % PILLAR_ICONS.length]} size={20} />
                    <span className="text-label-sm font-medium text-on-surface-variant">
                      {pillar.num}
                    </span>
                  </div>
                  <h3 className="mt-3 font-medium text-on-surface">{pillar.title}</h3>
                  <p className="mt-2 text-body-sm leading-relaxed text-on-surface-variant">
                    {pillar.description}
                  </p>
                  <p className="mt-3 border-t border-outline-variant/40 pt-3 text-label-sm font-medium text-primary">
                    {pillar.badgeText}
                  </p>
                </article>
              ))}
            </div>
          </div>
        )}

        {localized.workflow.length > 0 && (
          <section className="space-y-4 rounded-lg border border-outline-variant/40 bg-surface-container-low/60 p-4 sm:p-5">
            <div className="border-b border-outline-variant/40 pb-3">
              <h2 className="font-medium text-on-surface">{localized.roleContent.workflowTitle}</h2>
              <p className="mt-1 text-body-xs text-on-surface-variant">
                {localized.roleContent.workflowBadge}
              </p>
            </div>
            <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {localized.workflow.map(([step, content]) => (
                <li
                  key={step}
                  className="rounded-md border border-outline-variant/40 bg-surface-container-lowest p-3"
                >
                  <span className="text-label-sm font-medium text-primary">
                    {String(step).padStart(2, "0")}
                  </span>
                  <h3 className="mt-2 text-label-md font-medium text-on-surface">
                    {content.title}
                  </h3>
                  <p className="mt-1 text-body-xs text-on-surface-variant">{content.subtitle}</p>
                  <p className="mt-2 break-words font-mono text-body-xs text-on-surface-variant">
                    {content.source}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        )}

        <section className="space-y-4" aria-labelledby="help-faqs-title">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2
              id="help-faqs-title"
              className="font-serif text-headline-sm font-medium text-on-surface sm:text-headline-md"
            >
              {t("operationalFaqs")}
              {searchQuery && (
                <Badge tone="neutral" className="ms-2 align-middle">
                  {t("resultsCount", { count: filteredFaqs.length })}
                </Badge>
              )}
            </h2>
            {filteredFaqs.length > 0 && (
              <Button variant="ghost" size="sm" onClick={toggleAllFaqs}>
                <Icon name={isAllExpanded ? "collapse_all" : "expand_all"} size={16} />
                {isAllExpanded ? t("collapseAll") : t("expandAll")}
              </Button>
            )}
          </div>

          {filteredFaqs.length === 0 ? (
            <EmptyState
              icon="search_off"
              title={t("empty.title")}
              description={t("empty.description", { query: searchQuery })}
              action={
                searchQuery ? (
                  <Button variant="secondary" onClick={() => setSearchQuery("")}>
                    {t("empty.clear")}
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="space-y-2">
              {filteredFaqs.map(({ id, question, answer }) => {
                const isExpanded = expandedFaqs.has(id);
                const answerId = `help-faq-answer-${id}`;
                return (
                  <article
                    key={id}
                    className="overflow-hidden rounded-lg border border-outline-variant/40 bg-surface-container-low/50"
                  >
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      aria-controls={answerId}
                      onClick={() => toggleFaq(id)}
                      className="flex w-full items-center justify-between gap-4 p-4 text-start font-medium text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <span>{question}</span>
                      <Icon
                        name="expand_more"
                        size={20}
                        className={cn(
                          "shrink-0 text-on-surface-variant transition-transform",
                          isExpanded && "rotate-180 text-primary",
                        )}
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <m.div
                          id={answerId}
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: reduceMotion ? 0 : 0.25, ease: EASE.out }}
                          className="overflow-hidden"
                        >
                          <p className="border-t border-outline-variant/40 px-4 pb-4 pt-3 text-body-sm leading-relaxed text-on-surface-variant">
                            {answer}
                          </p>
                        </m.div>
                      )}
                    </AnimatePresence>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <footer className="border-t border-outline-variant/40 pt-4 text-body-sm text-on-surface-variant">
          <span className="font-medium text-on-surface">{t("footnote.contacts")} </span>
          <span>{t("footnote.committee")} · </span>
          <a
            href="mailto:registrar@nu.edu.eg"
            className="font-medium text-primary underline hover:text-primary-container"
          >
            registrar@nu.edu.eg
          </a>
          <p className="mt-2 text-label-sm">{t("footnote.location")}</p>
        </footer>
      </section>
    </div>
  );
}
