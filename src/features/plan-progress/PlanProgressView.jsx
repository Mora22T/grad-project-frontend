import { useState } from "react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useTranslation } from "react-i18next";
import { Badge, Card, EmptyState, Icon, StatCard, Tabs } from "@/components/ui";
import { PlanGrid } from "@/features/admin/study-plans/PlanGrid";
import { DURATION, EASE } from "@/motion/tokens";
import { PROGRESS_TONE } from "./tones";
import { formatNumber } from "@/utils/format";

const STATUSES = ["passed", "registered", "failed", "withdrawn", "unresolved", "not_taken"];

const TERM_ORDER = { fall: 0, spring: 1, summer: 2 };

/** The sheet the student follows, and what is waiting on it: retakes, courses in progress, what is next. */
function SheetSummary({ plan, forAdvisor }) {
  const { t } = useTranslation(["planProgress", "adminStudyPlans"]);
  const { counts } = plan;
  const open = [
    ...plan.terms.flatMap((term) => term.slots.map((slot) => ({ slot, term }))),
    ...(plan.extra_slots ?? []).map((slot) => ({ slot, term: slot })),
  ].filter(({ slot }) => slot.progress?.status === "not_taken");
  open.sort(
    (a, b) =>
      a.term.study_year - b.term.study_year ||
      TERM_ORDER[a.term.term_type] - TERM_ORDER[b.term.term_type],
  );
  const first = open[0]?.term;
  const next = first
    ? open.filter(
        ({ term }) => term.study_year === first.study_year && term.term_type === first.term_type,
      )
    : [];
  const retake = counts.failed + counts.withdrawn;
  const lines = [
    retake > 0 && {
      icon: "replay",
      text: t("planProgress:todo.retake", { n: formatNumber(retake) }),
      urgent: true,
    },
    counts.registered > 0 && {
      icon: "hourglass_empty",
      text: t("planProgress:todo.registered", { n: formatNumber(counts.registered) }),
    },
    first && {
      icon: "arrow_forward",
      text: t("planProgress:todo.next", {
        year: formatNumber(first.study_year),
        term: t(`adminStudyPlans:termType.${first.term_type}`),
        n: formatNumber(next.length),
        codes: next
          .map(({ slot }) => slot.course_code ?? slot.elective_pool_name)
          .slice(0, 4)
          .join(", "),
      }),
    },
  ].filter(Boolean);
  return (
    <Card className="flex flex-col gap-4 p-5 md:flex-row md:items-start md:justify-between">
      <div className="min-w-0">
        <p className="text-label-md text-on-surface-variant">{t("planProgress:sheetLabel")}</p>
        <p
          dir="ltr"
          className="font-serif text-headline-lg font-medium break-words text-on-surface rtl:text-end"
        >
          {plan.source_sheet ?? t("planProgress:sheetUnknown")}
        </p>
      </div>
      <div className="min-w-0 md:max-w-xl">
        <p className="text-label-md text-on-surface-variant">
          {t(forAdvisor ? "planProgress:todo.title" : "planProgress:todo.titleStudent")}
        </p>
        <ul className="mt-1 flex flex-col gap-1.5">
          {lines.length === 0 ? (
            <li className="text-body-md text-on-surface">{t("planProgress:todo.none")}</li>
          ) : (
            lines.map((line) => (
              <li key={line.icon} className="flex items-start gap-2 text-body-md text-on-surface">
                <Icon
                  name={line.icon}
                  size={18}
                  className={line.urgent ? "mt-0.5 text-error" : "mt-0.5 text-on-surface-variant"}
                />
                <bdi>{line.text}</bdi>
              </li>
            ))
          )}
        </ul>
      </div>
    </Card>
  );
}

/**
 * The student's plan sheet with progress on every slot. The grid is the admin Study plans grid;
 * the data comes from GET /student/plan or GET /advisor/students/:id/plan.
 * With `actual` (what the student really took) the page offers both views behind tabs.
 */
export function PlanProgressView({ plan, actual = null, forAdvisor = false, startWith = "actual" }) {
  const { t } = useTranslation("planProgress");
  const [view, setView] = useState(startWith);
  if (!plan.has_template) {
    return <EmptyState icon="grid_off" title={t("noSheetTitle")} description={t("noSheetBody")} />;
  }
  const { counts } = plan;
  return (
    <div className="flex flex-col gap-5">
      <SheetSummary plan={plan} forAdvisor={forAdvisor} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t("stats.credits")}
          value={formatNumber(plan.credits_passed)}
          hint={t("stats.creditsHint", { total: formatNumber(plan.graduation_credits) })}
        />
        <StatCard
          label={t("stats.sheetCredits")}
          value={formatNumber(plan.credits_passed_on_sheet)}
          hint={t("stats.sheetCreditsHint", {
            registered: formatNumber(plan.credits_registered_on_sheet),
          })}
        />
        <StatCard label={t("stats.passed")} value={formatNumber(counts.passed)} />
        <StatCard
          label={t("stats.attention")}
          value={formatNumber(counts.failed + counts.withdrawn)}
          hint={t("stats.attentionHint")}
        />
      </div>
      <ul aria-label={t("legend")} className="flex flex-wrap items-center gap-2">
        {STATUSES.map((status) => (
          <li key={status}>
            <Badge tone={PROGRESS_TONE[status]} dot>
              {t(`status.${status}`)} · {formatNumber(counts[status])}
            </Badge>
          </li>
        ))}
      </ul>
      {actual ? (
        <>
          <Tabs
            label={t("views.label")}
            value={view}
            onChange={setView}
            items={[
              { value: "actual", label: t("views.actual") },
              { value: "sheet", label: t("views.sheet") },
            ].sort((a) => (a.value === startWith ? -1 : 1))}
          />
          <AnimatePresence mode="wait" initial={false}>
            <m.div
              key={view}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: DURATION.small, ease: EASE.out }}
            >
              {view === "actual" ? actual : <PlanGrid plan={plan} />}
            </m.div>
          </AnimatePresence>
        </>
      ) : (
        <PlanGrid plan={plan} />
      )}
      {plan.unmatched_passed?.length > 0 && (
        <Card className="flex flex-col gap-2 p-5">
          <h2 className="text-headline-sm font-medium">{t("unmatchedTitle")}</h2>
          <p className="text-body-sm text-on-surface-variant">{t("unmatchedHint")}</p>
          <ul className="flex flex-wrap gap-2">
            {plan.unmatched_passed.map((c) => (
              <li key={c.course_id}>
                <Badge tone="neutral">
                  <bdi>{c.code}</bdi> · {formatNumber(c.credits)}
                  {c.letter ? ` · ${c.letter}` : ""}
                </Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
