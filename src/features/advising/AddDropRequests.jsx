import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button, Skeleton } from "@/components/ui";
import { useToast } from "@/hooks/useToast";
import { studentApi } from "@/services/api/student/student";
import { AddDropRequestCard } from "./AddDropRequestCard";
import { requestsKey } from "./requestKeys";

/** The student's own requests with their state; an open one can be cancelled. */
export function AddDropRequests() {
  const { t } = useTranslation("advising");
  const toast = useToast();
  const client = useQueryClient();
  const list = useQuery({ queryKey: requestsKey, queryFn: studentApi.addDropRequests });
  const cancel = useMutation({
    mutationFn: studentApi.cancelAddDrop,
    onSuccess: () => client.invalidateQueries({ queryKey: requestsKey }),
    onError: (e) => toast.error(e.message),
  });
  if (list.isPending) return <Skeleton className="h-24 w-full" />;
  if (!list.data?.items.length) return null;
  return (
    <section className="flex flex-col gap-3" aria-labelledby="my-requests">
      <h2 id="my-requests" className="text-headline-sm font-medium">{t("requests.mineTitle")}</h2>
      {list.data.items.map((r) => (
        <AddDropRequestCard key={r.id} request={r}>
          {r.status === "pending" && (
            <div>
              <Button variant="secondary" size="sm" loading={cancel.isPending} onClick={() => cancel.mutate(r.id)}>
                {t("requests.cancel")}
              </Button>
            </div>
          )}
        </AddDropRequestCard>
      ))}
    </section>
  );
}
