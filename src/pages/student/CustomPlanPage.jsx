import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ErrorState, PageHeader, Skeleton } from "@/components/ui";
import { CustomPlanView } from "@/features/advising/CustomPlanView";
import { SavedPlanView } from "@/features/advising/SavedPlanView";
import { studentApi } from "@/services/api/student/student";

export default function CustomPlanPage() {
  const { t } = useTranslation("advising");
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["student", "custom-plan"],
    queryFn: studentApi.customPlan,
  });
  const saved = useQuery({ queryKey: ["student", "saved-plan"], queryFn: studentApi.savedPlan });
  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow={[t("customPlan.eyebrow")]} title={t("customPlan.title")} description={t("customPlan.description")} />
      {saved.data?.saved && <SavedPlanView key={saved.data.updated_at} plan={saved.data} />}
      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : isError ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : (
        <>
          {saved.data?.saved && <h2 className="text-headline-sm font-medium">{t("savedPlan.proposalTitle")}</h2>}
          <CustomPlanView plan={data} />
        </>
      )}
    </div>
  );
}
