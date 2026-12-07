import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Badge,
  Card,
  CardHeader,
  DataTable,
  ErrorState,
  PageHeader,
  Tabs,
} from "@/components/ui";
import { PageLoader } from "@/components/common/PageLoader";
import { getAdvisorRules } from "@/services/api/advisor/rules";
import { formatNumber } from "@/utils/format";

const TABS = ["advising", "registration", "courses", "addDrop", "grades"];

// A standing band ends where the next one starts, so its stored maximum is exclusive.
function range(row, name, inclusive = false, maxExclusive = false) {
  const min = row[`min_${name}`];
  const max = row[`max_${name}`];
  if (min == null && max == null) return "—";
  const lower =
    min == null
      ? ""
      : `${inclusive && !row[`min_${name}_inclusive`] ? ">" : "≥"} ${formatNumber(min)}`;
  const upper =
    max == null
      ? ""
      : `${maxExclusive || (inclusive && !row[`max_${name}_inclusive`]) ? "<" : "≤"} ${formatNumber(max)}`;
  return <bdi>{[lower, upper].filter(Boolean).join(" · ")}</bdi>;
}

/** Read-only rules for advisors: advising, registration, courses, add/drop and grades. */
export default function AdvisorRulesPage() {
  const { t } = useTranslation("advisorRules");
  const [tab, setTab] = useState("advising");
  const query = useQuery({ queryKey: ["advisor", "rules"], queryFn: getAdvisorRules });
  const num = (value) => (value == null ? "—" : formatNumber(value));
  const source = {
    key: "source",
    header: t("source"),
    render: (row) => row.source_reference ?? "—",
  };
  const bylawName = (code) => t(`bylaws.${code}`, { defaultValue: code });

  const columns = {
    registration: [
      { key: "priority", header: t("priority"), render: (row) => num(row.priority) },
      {
        key: "term",
        header: t("term"),
        render: (row) => t(`termTypes.${row.term_type}`, { defaultValue: row.term_type }),
      },
      {
        key: "population",
        header: t("population"),
        render: (row) => t(`populations.${row.population}`, { defaultValue: row.population }),
      },
      { key: "cgpa", header: t("cgpa"), render: (row) => range(row, "cgpa", true) },
      { key: "min", header: t("minCredits"), render: (row) => num(row.min_credits) },
      { key: "max", header: t("maxCredits"), render: (row) => num(row.max_credits) },
      source,
    ],
    standing: [
      {
        key: "level",
        header: t("standing"),
        render: (row) => t(`levels.${row.level}`, { defaultValue: row.level }),
      },
      {
        key: "credits",
        header: t("earnedCredits"),
        render: (row) => range(row, "credits_passed", false, true),
      },
      source,
    ],
    grades: [
      { key: "letter", header: t("grade"), render: (row) => row.letter },
      { key: "points", header: t("points"), render: (row) => num(row.grade_points) },
      { key: "pct", header: t("percentage"), render: (row) => range(row, "percentage", true) },
      source,
    ],
    requirements: [
      { key: "code", header: t("course"), render: (row) => <bdi>{row.code}</bdi> },
      { key: "title", header: t("courseTitle"), render: (row) => row.title },
      { key: "bylaw", header: t("bylaw"), render: (row) => bylawName(row.bylaw_code) },
      { key: "min", header: t("passedCredits"), render: (row) => num(row.min_credits_passed) },
      source,
    ],
  };

  const table = (rows, cols, title) => (
    <DataTable
      columns={cols}
      rows={rows ?? []}
      getRowId={(row, index) => row.id ?? row.course_id ?? index}
      minWidth={520}
      caption={title}
      empty={t("noRules")}
    />
  );
  const perBylaw = (pick, cols, section) =>
    query.data.bylaws.map((bylaw) => {
      const title = `${bylawName(bylaw.code)} · ${t(section)}`;
      return (
        <Card className="min-w-0" key={`${section}-${bylaw.code}`}>
          <CardHeader title={title} subtitle={bylaw.source_reference} />
          {table(pick(bylaw), cols, title)}
        </Card>
      );
    });

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title={t("title")}
        description={t("intro")}
        meta={<Badge>{t("readOnly")}</Badge>}
      />
      <Tabs
        label={t("sections")}
        value={tab}
        onChange={setTab}
        items={TABS.map((value) => ({ value, label: t(`tabs.${value}`) }))}
      />
      {query.isPending ? (
        <PageLoader />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={query.refetch} />
      ) : (
        <>
          {tab === "advising" && (
            <>
              <Card className="min-w-0 p-5">
                <ul className="flex list-disc flex-col gap-2 ps-5 text-body-md text-on-surface">
                  <li>{t("advising.scope")}</li>
                  <li>{t("advising.lowCgpa")}</li>
                  <li>{t("advising.graduating")}</li>
                </ul>
              </Card>
              {perBylaw((bylaw) => bylaw.standing_bands, columns.standing, "standingTitle")}
            </>
          )}
          {tab === "registration" && (
            <>
              <Alert tone="info">{t("registration.note")}</Alert>
              {perBylaw((bylaw) => bylaw.credit_limits, columns.registration, "creditLimits")}
            </>
          )}
          {tab === "courses" && (
            <Card className="min-w-0">
              <CardHeader title={t("courses.title")} subtitle={t("courses.subtitle")} />
              {table(query.data.credit_requirements, columns.requirements, t("courses.title"))}
            </Card>
          )}
          {tab === "addDrop" && (
            <Alert tone="warning" title={t("addDrop.title")}>
              {t("addDrop.body")}
            </Alert>
          )}
          {tab === "grades" && (
            <>
              <Card className="min-w-0 p-5">
                <ul className="flex list-disc flex-col gap-2 ps-5 text-body-md text-on-surface">
                  <li>{t("grades.highest")}</li>
                  <li>{t("grades.withdrawn")}</li>
                  <li>{t("grades.failed")}</li>
                </ul>
              </Card>
              {perBylaw((bylaw) => bylaw.grade_scale?.entries, columns.grades, "gradeScale")}
            </>
          )}
        </>
      )}
    </div>
  );
}
