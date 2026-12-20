import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Button, ErrorState, PageHeader, Skeleton } from "@/components/ui";
import { PlanProgressView } from "@/features/plan-progress/PlanProgressView";
import { PATHS } from "@/routes/paths";
import { studentApi } from "@/services/api/student/student";

export default function MyPlanPage() {
  const { t } = useTranslation("planProgress");
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["student", "plan"],
    queryFn: studentApi.plan,
  });
  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow={[t("eyebrow")]} title={t("title")} description={t("description")}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button as={Link} icon="route" to={PATHS.student.customPlan}>
              {t("advising:customPlanLink")}
            </Button>
            <Button as={Link} variant="secondary" icon="swap_horiz" to={PATHS.student.addDrop}>
              {t("advising:addDropLink")}
            </Button>
          </div>
        }
      />
      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : isError ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : (
        <PlanProgressView plan={data} />
      )}
    </div>
  );
}
