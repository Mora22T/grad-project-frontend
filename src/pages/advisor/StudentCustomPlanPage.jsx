import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import { Button, ErrorState, PageHeader, Skeleton } from "@/components/ui";
import { CustomPlanView } from "@/features/advising/CustomPlanView";
import { SavedPlanView } from "@/features/advising/SavedPlanView";
import { useToast } from "@/hooks/useToast";
import { advisorStudentsApi } from "@/services/api/advisor/students";
import { advisorUrl, paths } from "./advisorData";

export default function StudentCustomPlanPage() {
  const { t } = useTranslation("advising");
  const toast = useToast();
  const client = useQueryClient();
  const { studentId } = useParams();
  const plan = useQuery({
    queryKey: ["advisor", "custom-plan", studentId],
    queryFn: () => advisorStudentsApi.customPlan(studentId),
  });
  const graduation = useQuery({
    queryKey: ["advisor", "expected-graduation", studentId],
    queryFn: () => advisorStudentsApi.expectedGraduation(studentId),
  });
  const savedKey = ["advisor", "saved-plan", studentId];
  const saved = useQuery({ queryKey: savedKey, queryFn: () => advisorStudentsApi.savedPlan(studentId) });
  const saveEngine = useMutation({
    mutationFn: () => advisorStudentsApi.saveEnginePlan(studentId),
    onSuccess: () => {
      toast.success(t("savedPlan.saved"));
      client.invalidateQueries({ queryKey: savedKey });
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={[t("customPlan.eyebrow")]}
        title={t("customPlan.advisorTitle")}
        description={t("customPlan.advisorDescription")}
        actions={
          <>
            {plan.data?.has_template && (
              <Button icon="save" loading={saveEngine.isPending} onClick={() => saveEngine.mutate()}>
                {saved.data?.saved ? t("savedPlan.replaceWithProposal") : t("savedPlan.saveProposal")}
              </Button>
            )}
            <Button as={Link} variant="secondary" icon="arrow_back" to={advisorUrl(paths.studentOverview, { studentId })}>
              {t("backToStudent")}
            </Button>
          </>
        }
      />
      {saved.data?.saved && (
        <SavedPlanView
          key={saved.data.updated_at}
          plan={saved.data}
          edit={{
            queryKey: savedKey,
            save: (terms) => advisorStudentsApi.replaceSavedPlan(studentId, terms),
            remove: () => advisorStudentsApi.deleteSavedPlan(studentId),
          }}
        />
      )}
      {plan.isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : plan.isError ? (
        <ErrorState error={plan.error} onRetry={plan.refetch} />
      ) : (
        <>
          {saved.data?.saved && <h2 className="text-headline-sm font-medium">{t("savedPlan.proposalTitle")}</h2>}
          <CustomPlanView plan={plan.data} graduation={graduation.data} />
        </>
      )}
    </div>
  );
}
