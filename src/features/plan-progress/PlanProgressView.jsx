import { useTranslation } from "react-i18next";
import { Badge, EmptyState, StatCard } from "@/components/ui";
import { PlanGrid } from "@/features/admin/study-plans/PlanGrid";
import { PROGRESS_TONE } from "./tones";
import { formatNumber } from "@/utils/format";

const STATUSES = ["passed", "registered", "failed", "withdrawn", "unresolved", "not_taken"];

/**
 * The student's plan sheet with progress on every slot. The grid is the admin Study plans grid;
 * the data comes from GET /student/plan or GET /advisor/students/:id/plan.
 */
export function PlanProgressView({ plan }) {
  const { t } = useTranslation("planProgress");
  if (!plan.has_template) {
    return <EmptyState icon="grid_off" title={t("noSheetTitle")} description={t("noSheetBody")} />;
  }
  const { counts } = plan;
  return (
    <div className="flex flex-col gap-5">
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
        {plan.source_sheet && (
          <li className="text-label-md text-on-surface-variant">
            <bdi>{t("sheet", { name: plan.source_sheet })}</bdi>
          </li>
        )}
      </ul>
      <PlanGrid plan={plan} />
    </div>
  );
}
