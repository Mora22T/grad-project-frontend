import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import { Button, PageHeader } from "@/components/ui";
import { AddDropChecker } from "@/features/advising/AddDropChecker";
import { advisorStudentsApi } from "@/services/api/advisor/students";
import { advisorUrl, paths } from "./advisorData";

export default function StudentAddDropPage() {
  const { t } = useTranslation("advising");
  const { studentId } = useParams();
  const courses = useQuery({
    queryKey: ["advisor", "student-courses", studentId, "add-drop"],
    queryFn: () => advisorStudentsApi.courses(studentId),
  });
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={[t("addDrop.eyebrow")]}
        title={t("addDrop.title")}
        description={t("addDrop.advisorDescription")}
        actions={
          <Button as={Link} variant="secondary" icon="arrow_back" to={advisorUrl(paths.studentOverview, { studentId })}>
            {t("backToStudent")}
          </Button>
        }
      />
      <AddDropChecker
        queryKey={["advisor", "add-drop", studentId]}
        addOptions={courses.data?.items ?? []}
        check={(body) => advisorStudentsApi.addDropCheck(studentId, body)}
      />
    </div>
  );
}
