import { useTranslation } from "react-i18next";
import { PageHeader } from "@/components/ui";
import { AddDropChecker } from "@/features/advising/AddDropChecker";
import { AddDropRequests } from "@/features/advising/AddDropRequests";
import { requestsKey } from "@/features/advising/requestKeys";
import { studentApi } from "@/services/api/student/student";

export default function AddDropPage() {
  const { t } = useTranslation("advising");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow={[t("addDrop.eyebrow")]} title={t("addDrop.title")} description={t("addDrop.description")} />
      <AddDropChecker
        queryKey={["student", "add-drop"]}
        check={studentApi.addDropCheck}
        request={{ send: studentApi.requestAddDrop, queryKey: requestsKey }}
      />
      <AddDropRequests />
    </div>
  );
}
