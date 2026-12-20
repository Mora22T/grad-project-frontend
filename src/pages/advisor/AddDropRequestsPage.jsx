import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Button, EmptyState, ErrorState, Field, PageHeader, Skeleton, Tabs, Textarea } from "@/components/ui";
import { AddDropRequestCard } from "@/features/advising/AddDropRequestCard";
import { useToast } from "@/hooks/useToast";
import { addDropRequestsApi } from "@/services/api/shared/advising";
import { advisorUrl, paths } from "./advisorData";

const STATUSES = ["pending", "approved", "rejected", "cancelled"];

function Decide({ request }) {
  const { t } = useTranslation("advising");
  const toast = useToast();
  const client = useQueryClient();
  const [note, setNote] = useState("");
  const decide = useMutation({
    mutationFn: (decision) => addDropRequestsApi.decide(request.id, decision, note.trim()),
    onSuccess: () => client.invalidateQueries({ queryKey: ["advisor", "add-drop-requests"] }),
    onError: (e) => toast.error(e.message),
  });
  return (
    <div className="flex flex-col gap-3 border-t border-outline-variant/70 pt-4">
      <Field label={t("requests.decisionNote")}>
        {(field) => <Textarea {...field} rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />}
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button icon="check" loading={decide.isPending} onClick={() => decide.mutate("approved")}>
          {t("requests.approve")}
        </Button>
        <Button variant="secondary" icon="close" loading={decide.isPending} onClick={() => decide.mutate("rejected")}>
          {t("requests.reject")}
        </Button>
      </div>
      <p className="text-body-sm text-on-surface-variant">{t("requests.recordOnly")}</p>
    </div>
  );
}

/** The advisor's inbox of add/drop requests from assigned students. */
export default function AddDropRequestsPage() {
  const { t } = useTranslation("advising");
  const [status, setStatus] = useState("pending");
  const list = useQuery({
    queryKey: ["advisor", "add-drop-requests", status],
    queryFn: () => addDropRequestsApi.list(status),
  });
  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow={[t("requests.eyebrow")]} title={t("requests.advisorTitle")} description={t("requests.advisorDescription")} />
      <Tabs
        label={t("requests.filter")}
        value={status}
        onChange={setStatus}
        items={STATUSES.map((value) => ({ value, label: t(`requests.status.${value}`) }))}
      />
      {list.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={list.refetch} />
      ) : list.data.items.length === 0 ? (
        <EmptyState icon="swap_horiz" title={t("requests.emptyTitle")} description={t("requests.emptyBody")} />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {list.data.items.map((r) => (
            <AddDropRequestCard
              key={r.id}
              request={r}
              who={
                <Link className="hover:underline" to={advisorUrl(paths.studentOverview, { studentId: r.student_id })}>
                  {r.student_name ?? t("requests.student", { id: r.university_id })}
                </Link>
              }
            >
              {r.status === "pending" && <Decide request={r} />}
            </AddDropRequestCard>
          ))}
        </div>
      )}
    </div>
  );
}
