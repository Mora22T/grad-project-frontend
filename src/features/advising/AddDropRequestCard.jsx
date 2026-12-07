import { useTranslation } from "react-i18next";
import { Badge, Card, CardBody, CardHeader } from "@/components/ui";
import { formatNumber } from "@/utils/format";

const TONE = { pending: "warning", approved: "success", rejected: "danger", cancelled: "neutral" };

function Courses({ label, items }) {
  if (!items.length) return null;
  return (
    <div className="min-w-0">
      <h4 className="text-label-md text-on-surface-variant">{label}</h4>
      <ul className="mt-1 flex flex-col gap-0.5 text-body-md">
        {items.map((c) => (
          <li key={c.course_id}>
            <bdi className="font-medium">{c.course_code}</bdi> <span className="text-on-surface-variant">{c.title}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One add/drop request: what is asked, the credit numbers, the state and the advisor's note. */
export function AddDropRequestCard({ request, who, children }) {
  const { t } = useTranslation("advising");
  return (
    <Card className="min-w-0">
      <CardHeader
        title={who ?? t("requests.term", { season: t(`customPlan.season.${request.term_type}`), year: request.academic_year })}
        subtitle={who ? t("requests.term", { season: t(`customPlan.season.${request.term_type}`), year: request.academic_year }) : undefined}
        actions={<Badge tone={TONE[request.status]}>{t(`requests.status.${request.status}`)}</Badge>}
      />
      <CardBody className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Courses label={t("requests.drop")} items={request.drop} />
          <Courses label={t("requests.add")} items={request.add} />
        </div>
        <p className="text-body-sm text-on-surface-variant">
          {t("requests.credits", {
            before: formatNumber(request.credits_before),
            after: formatNumber(request.credits_after),
            limit: request.credit_limit == null ? "—" : formatNumber(request.credit_limit),
          })}
        </p>
        {request.student_note && (
          <p className="text-body-md">
            <span className="text-on-surface-variant">{t("requests.studentNote")}: </span>
            {request.student_note}
          </p>
        )}
        {request.decision_note && (
          <p className="text-body-md">
            <span className="text-on-surface-variant">{t("requests.decisionNote")}: </span>
            {request.decision_note}
          </p>
        )}
        {children}
      </CardBody>
    </Card>
  );
}
