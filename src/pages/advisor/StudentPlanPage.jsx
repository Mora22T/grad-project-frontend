import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import { Button, ErrorState, PageHeader, Skeleton } from "@/components/ui";
import { PlanProgressView } from "@/features/plan-progress/PlanProgressView";
import { advisorStudentsApi } from "@/services/api/advisor/students";
import { advisorUrl, paths } from "./advisorData";
import { StudentPlanTimeline } from "./StudentPlanTimeline";

export default function StudentPlanPage() {
  const { t } = useTranslation("planProgress");
  const { studentId } = useParams();
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["advisor", "student-plan", studentId],
    queryFn: () => advisorStudentsApi.plan(studentId),
  });
  const record = useQuery({
    queryKey: ["advisor", "student", studentId],
    queryFn: () => advisorStudentsApi.get(studentId),
  });
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={[t("eyebrow")]}
        title={t("eyebrow")}
        description={t("advisorDescription")}
        actions={
          <Button
            as={Link}
            variant="secondary"
            icon="arrow_back"
            to={advisorUrl(paths.studentOverview, { studentId })}
          >
            {t("backToStudent")}
          </Button>
        }
      />
      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : isError ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : (
        <PlanProgressView
          plan={data}
          forAdvisor
          actual={
            record.data?.transcript ? (
              <StudentPlanTimeline plan={data} transcript={record.data.transcript} />
            ) : null
          }
        />
      )}
    </div>
  );
}
