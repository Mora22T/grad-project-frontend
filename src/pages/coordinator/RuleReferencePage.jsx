import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  Field,
  Select,
  EmptyState,
  PageHeader,
  StatCard,
} from "@/components/ui";
import { PageLoader } from "@/components/common/PageLoader";
import { PATHS } from "@/routes/paths";
import { useListParams } from "@/hooks/useListParams";
import { getBylawReference } from "@/services/api/coordinator/rules";
import { formatNumber } from "@/utils/format";
const BYLAW_CODES = ["old_cs", "bylaw_2025"];
function ManagementFilter({ label, value, onChange, options, all }) {
  return (
    <Field label={label}>
      {(props) => (
        <Select
          {...props}
          value={value ?? ""}
          onChange={(event) => onChange(event.target.value)}
          options={all ? [{ value: "", label: all }, ...options] : options}
        />
      )}
    </Field>
  );
}

function ForecastState({ pending, error, retry, empty = "noRun" }) {
  const { t } = useTranslation("coordinatorRuleReference");
  if (pending) return <PageLoader />;
  return (
    <EmptyState
      icon={error ? "error" : "search_off"}
      title={t(
        error?.code === "FORECAST_PROPOSAL_UNAVAILABLE"
          ? "proposalUnavailable"
          : error
            ? "loadError"
            : empty,
      )}
      action={
        error &&
        error.code !== "FORECAST_PROPOSAL_UNAVAILABLE" && (
          <Button variant="secondary" onClick={retry}>
            {t("retry")}
          </Button>
        )
      }
    />
  );
}

const categories = ["creditLimits", "standing", "grades"];

function range(row, name, inclusive = false) {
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
      : `${inclusive && !row[`max_${name}_inclusive`] ? "<" : "≤"} ${formatNumber(max)}`;
  return <bdi>{[lower, upper].filter(Boolean).join(" · ")}</bdi>;
}

export default function RuleReferencePage() {
  const { t } = useTranslation("coordinatorRuleReference");
  const { params, setParam } = useListParams({ category: "creditLimits" });
  const { bylaw, category } = params;
  const query = useQuery({
    queryKey: ["coordinator", "bylaw-reference"],
    queryFn: getBylawReference,
  });
  const norm = (value) =>
    value == null
      ? "—"
      : typeof value === "boolean"
        ? t(value ? "yes" : "no")
        : formatNumber(value);
  const source = {
    key: "source",
    header: t("source"),
    render: (row) => row.source_reference ?? "—",
  };
  const numberColumn = (key, title = key) => ({
    key,
    header: t(title),
    render: (row) => norm(row[key]),
  });
  const columns = {
    creditLimits: [
      numberColumn("priority"),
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
      numberColumn("min_credits", "minCredits"),
      numberColumn("max_credits", "maxCredits"),
      source,
    ],
    standing: [
      {
        key: "level",
        header: t("standing"),
        render: (row) => t(`levels.${row.level}`, { defaultValue: row.level }),
      },
      { key: "credits", header: t("earnedCredits"), render: (row) => range(row, "credits_passed") },
      source,
    ],
    grades: [
      { key: "letter", header: t("grade"), render: (row) => row.letter },
      numberColumn("grade_points", "points"),
      {
        key: "percentage",
        header: t("percentage"),
        render: (row) => range(row, "percentage", true),
      },
      source,
    ],
  };
  const chosen = categories.includes(category) ? category : categories[0];
  const comparison = [
    {
      key: "parameter",
      header: t("parameter"),
      render: (row) => t(`parameters.${row.parameter}`, { defaultValue: row.parameter }),
    },
    ...BYLAW_CODES.map((code) => ({
      key: code,
      header: t(`bylaws.${code}`),
      render: (row) => (
        <>
          {norm(row[code])}
          {row[`${code}_source`] && (
            <small className="block text-on-surface-variant">{row[`${code}_source`]}</small>
          )}
        </>
      ),
    })),
  ];
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title={t("rulesTitle")}
        description={t("rulesIntro")}
        meta={<Badge>{t("readOnly")}</Badge>}
        actions={
          <Button as={Link} variant="secondary" icon="upload_file" to={PATHS.coordinator.rulesImport}>
            {t("advising:rulesImport.link")}
          </Button>
        }
      />
      {query.isPending || query.isError ? (
        <ForecastState pending={query.isPending} error={query.error} retry={query.refetch} />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            {query.data.bylaws.map((row) => (
              <StatCard
                key={row.code}
                icon="gavel"
                label={t(`bylaws.${row.code}`)}
                value={formatNumber(row.rule_count)}
                hint={t("registeredRules")}
              />
            ))}
          </div>
          <Card className="min-w-0">
            <CardHeader title={t("comparison")} />
            <DataTable
              columns={comparison}
              rows={query.data.comparison}
              getRowId={(row) => row.parameter}
              minWidth={630}
              caption={t("comparison")}
              empty={t("noRules")}
            />
          </Card>
          <Card className="grid items-end gap-3 p-4 sm:grid-cols-2">
            <ManagementFilter
              label={t("bylaw")}
              all={t("allBylaws")}
              value={bylaw}
              onChange={(value) => setParam("bylaw", value)}
              options={BYLAW_CODES.map((value) => ({ value, label: t(`bylaws.${value}`) }))}
            />
            <ManagementFilter
              label={t("category")}
              value={chosen}
              onChange={(value) => setParam("category", value)}
              options={categories.map((value) => ({ value, label: t(value) }))}
            />
          </Card>
          {query.data.bylaws
            .filter((row) => !bylaw || row.code === bylaw)
            .map((row) => {
              const rows =
                {
                  creditLimits: row.credit_limits,
                  standing: row.standing_bands,
                  grades: row.grade_scale?.entries,
                }[chosen] ?? [];
              const title = `${t(`bylaws.${row.code}`)} · ${t(chosen)}`;
              return (
                <Card className="min-w-0" key={row.code}>
                  <CardHeader title={title} subtitle={row.source_reference} />
                  <DataTable
                    columns={columns[chosen]}
                    rows={rows}
                    getRowId={(rule) => rule.id}
                    minWidth={560}
                    caption={title}
                    empty={t("noRules")}
                  />
                </Card>
              );
            })}
          {bylaw && !query.data.bylaws.some((row) => row.code === bylaw) && (
            <Alert
              tone="info"
              actions={
                <Button variant="ghost" onClick={() => setParam("bylaw", "")}>
                  {t("clearFilters")}
                </Button>
              }
            >
              {t("noRules")}
            </Alert>
          )}
        </>
      )}
    </div>
  );
}
