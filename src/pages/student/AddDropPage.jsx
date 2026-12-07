import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/components/ui";
import { AddDropChecker } from "@/features/advising/AddDropChecker";
import { studentApi } from "@/services/api/student/student";

export default function AddDropPage() {
  const { t } = useTranslation("advising");
  const courses = useQuery({
    queryKey: ["student", "my-courses", "add-drop"],
    queryFn: () => studentApi.myCourses({ page_size: 100 }),
  });
  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow={[t("addDrop.eyebrow")]} title={t("addDrop.title")} description={t("addDrop.description")} />
      <AddDropChecker
        queryKey={["student", "add-drop"]}
        addOptions={courses.data?.items ?? []}
        check={studentApi.addDropCheck}
      />
    </div>
  );
}
