import { useTranslation } from "react-i18next";
import { Alert, Badge, Card, CardBody, CardHeader, EmptyState, StatCard } from "@/components/ui";
import { formatNumber } from "@/utils/format";

// The backend returns its assumptions as English sentences; these keys localise the known ones.
const ASSUMPTION_KEYS = {
  "courses registered now are counted as passed": "registeredPassed",
  "CGPA stays at its current value": "cgpaFixed",
  "no summer terms are used": "noSummer",
  "a course is planned only in the season of its official sheet term": "sheetSeason",
  "no graduating allowance above the normal cap": "noAllowance",
  "a course is planned in its sheet season or in any season where past terms show it ran": "seasonHistory",
  "a summer term is used only when it finishes the plan, with the graduating cap of the limits table, and may not be offered": "summerFinish",
  "a category slot (for example HUMA 103) is filled by a passed course of its accepted list, each course once": "categorySlots",
};

/**
 * The computed plan: why it is needed, the projected last term, and each coming term.
 * `graduation` (advisor only) is GET .../expected-graduation and adds the prediction status.
 */
export function CustomPlanView({ plan, graduation }) {
  const { t } = useTranslation("advising");
  const term = (x) => t("customPlan.term", { season: t(`customPlan.season.${x.term_type}`), year: x.academic_year });
  if (!plan.has_template) {
    return (
      <EmptyState icon="grid_off" title={t("customPlan.noSheetTitle")} description={t("customPlan.noSheetBody")} />
    );
  }
  const last = plan.projected_graduation;
  return (
    <div className="flex flex-col gap-5">
      {plan.needs_custom_plan ? (
        <Alert tone="warning" title={t("customPlan.neededTitle")}>
          <ul className="list-disc ps-5">
            {plan.reasons.map((r) => (
              <li key={r}>{t(`customPlan.reason.${r}`, { defaultValue: r })}</li>
            ))}
          </ul>
        </Alert>
      ) : (
        <Alert tone="success" title={t("customPlan.onSheetTitle")}>
          {t("customPlan.onSheetBody")}
        </Alert>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t("customPlan.expectedLast")}
          value={last ? term(last) : "—"}
          hint={last ? t("customPlan.graduationYear", { year: last.academic_year }) : t(`customPlan.status.${graduation?.status ?? "NONE"}`)}
        />
        <StatCard
          label={t("customPlan.termsLeft")}
          value={formatNumber(graduation?.terms_remaining ?? plan.terms.length)}
        />
        <StatCard
          label={t("customPlan.creditsPassed")}
          value={formatNumber(plan.credits_passed)}
          hint={t("customPlan.expectedBySheet", { value: formatNumber(plan.credits_expected_by_sheet) })}
        />
        <StatCard label={t("customPlan.cgpa")} value={plan.cgpa == null ? "—" : formatNumber(plan.cgpa, { minimumFractionDigits: 2 })} />
      </div>
      {plan.warnings?.filter((w) => w.code === "CREDITS_BELOW_GRADUATION").map((w) => (
        <Alert key={w.code} tone="warning" title={t("customPlan.creditsBelowTitle")}>
          {t("customPlan.creditsBelowBody", { missing: formatNumber(w.missing_credits), total: formatNumber(plan.credits_planned_total + w.missing_credits) })}
        </Alert>
      ))}
      {plan.unplaced.length > 0 && (
        <Alert tone="warning" title={t("customPlan.unplacedTitle")}>
          <bdi>{plan.unplaced.map((c) => c.code ?? t("customPlan.elective")).join(", ")}</bdi>
        </Alert>
      )}
      <ol className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {plan.terms.map((x) => (
          <li key={`${x.academic_year}-${x.term_type}`} className="min-w-0">
            <Card className="h-full">
              <CardHeader
                title={term(x)}
                actions={
                  <span className="flex flex-wrap items-center justify-end gap-1.5">
                    {x.if_offered && <Badge tone="warning">{t("customPlan.ifOffered")}</Badge>}
                    <Badge tone="neutral">
                      {t("customPlan.load", { credits: formatNumber(x.credits), max: formatNumber(x.max_credits) })}
                    </Badge>
                  </span>
                }
              />
              <CardBody>
                <ul className="flex flex-col gap-1.5">
                  {x.courses.map((c, i) => (
                    <li key={`${c.course_id ?? "e"}-${i}`} className="flex items-baseline justify-between gap-3 text-body-md">
                      <span className="min-w-0">
                        <bdi className="font-medium">{c.code ?? t("customPlan.elective")}</bdi>{" "}
                        <span className="text-on-surface-variant">{c.title}</span>
                      </span>
                      <span className="shrink-0 text-label-md text-on-surface-variant">{formatNumber(c.credits)}</span>
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>
          </li>
        ))}
      </ol>
      <Card>
        <CardHeader title={t("customPlan.assumptionsTitle")} />
        <CardBody>
          <ul className="list-disc ps-5 text-body-md text-on-surface-variant">
            {plan.assumptions.map((a) => (
              <li key={a}>{ASSUMPTION_KEYS[a] ? t(`customPlan.assumption.${ASSUMPTION_KEYS[a]}`) : a}</li>
            ))}
          </ul>
          <p className="mt-3 text-body-sm text-on-surface-variant">{t("customPlan.notSaved")}</p>
        </CardBody>
      </Card>
    </div>
  );
}
