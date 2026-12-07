import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ErrorState, PageHeader, Skeleton } from "@/components/ui";
import { PlanProgressView } from "@/features/plan-progress/PlanProgressView";
import { studentApi } from "@/services/api/student/student";

export default function MyPlanPage() {
  const { t } = useTranslation("planProgress");
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["student", "plan"],
    queryFn: studentApi.plan,
  });
  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow={[t("eyebrow")]} title={t("title")} description={t("description")} />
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
