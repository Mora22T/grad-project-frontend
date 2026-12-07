import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import { Button, ErrorState, PageHeader, Skeleton } from "@/components/ui";
import { CustomPlanView } from "@/features/advising/CustomPlanView";
import { advisorStudentsApi } from "@/services/api/advisor/students";
import { advisorUrl, paths } from "./advisorData";

export default function StudentCustomPlanPage() {
  const { t } = useTranslation("advising");
  const { studentId } = useParams();
  const plan = useQuery({
    queryKey: ["advisor", "custom-plan", studentId],
    queryFn: () => advisorStudentsApi.customPlan(studentId),
  });
  const graduation = useQuery({
    queryKey: ["advisor", "expected-graduation", studentId],
    queryFn: () => advisorStudentsApi.expectedGraduation(studentId),
  });
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={[t("customPlan.eyebrow")]}
        title={t("customPlan.advisorTitle")}
        description={t("customPlan.advisorDescription")}
        actions={
          <Button as={Link} variant="secondary" icon="arrow_back" to={advisorUrl(paths.studentOverview, { studentId })}>
            {t("backToStudent")}
          </Button>
        }
      />
      {plan.isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : plan.isError ? (
        <ErrorState error={plan.error} onRetry={plan.refetch} />
      ) : (
        <CustomPlanView plan={plan.data} graduation={graduation.data} />
      )}
    </div>
  );
}
