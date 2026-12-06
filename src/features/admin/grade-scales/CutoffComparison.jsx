import { useState } from "react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useTranslation } from "react-i18next";
import { Button, Card, Icon, Switch, Tabs } from "@/components/ui";
import { formatPct, formatPoints } from "@/features/admin/bylaws/numbers";
import { bylawName } from "@/features/admin/credit-limits/constants";
import { DURATION, EASE, SPRING } from "@/motion/tokens";
import { cn } from "@/utils/cn";
import { formatNumber } from "@/utils/format";

const BAR_TONES = ["bg-primary/30", "bg-primary"];
const SWATCH_TONES = ["bg-primary/30 border border-primary/40", "bg-primary"];

/**
 * "Framework minimum cutoff comparison": for each letter, the value in the two compared
 * bylaws (older first) as paired bars. The metric switches between the lowest score and the
 * grade points, "only changed" hides letters that are the same in both bylaws, and hovering
 * or pinning a letter highlights the same letter on the scale cards above.
 */
export function CutoffComparison({ summary, activeLetter, pinnedLetter, onActiveLetter, onPin }) {
  const { t } = useTranslation(["adminGradeScales", "adminCreditLimits"]);
  const [metric, setMetric] = useState("min");
  const [changedOnly, setChangedOnly] = useState(false);
  const ids = summary.compared_bylaw_ids;
  const scales = ids
    .map((id) => summary.by_bylaw.find((scale) => scale.bylaw_id === id))
    .filter(Boolean);
  const floorLetter = scales.at(-1)?.passing_floor_letter;
  const valueKey = metric === "min" ? "min_percentage" : "grade_points";
  const barMax = metric === "min" ? 100 : 4;
  const fmt = metric === "min" ? formatPct : formatPoints;

  const letters = summary.comparison
    .map((row) => {
      const values = ids.map((id) => row.by_bylaw.find((entry) => entry.bylaw_id === id));
      const [first, last] = values.map((value) => (value ? Number(value[valueKey]) : null));
      return {
        ...row,
        values,
        delta: first === null || last === null ? null : Number((last - first).toFixed(2)),
      };
    })
    .filter((row) => row.values.every((value) => value && value[valueKey] !== null));
  const shown = changedOnly ? letters.filter((row) => row.delta !== 0) : letters;

  if (scales.length < 2) return null;

  return (
    <Card className="p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="flex items-center gap-2 font-serif text-headline-md font-medium text-on-surface">
          <Icon name="difference" size={22} className="text-primary" />
          {t("compare.title")}
        </h2>
        <ul className="flex flex-wrap gap-4 text-body-sm text-on-surface-variant">
          {scales.map((scale, i) => (
            <li key={scale.bylaw_id} className="flex items-center gap-2">
              <span aria-hidden="true" className={cn("size-3 rounded-sm", SWATCH_TONES[i])} />
              {bylawName(t, scale.bylaw_code)}
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-1 text-body-sm text-on-surface-variant">
        {summary.pass_percentage_delta !== null &&
          t("compare.subtitle", {
            delta: formatNumber(Number(summary.pass_percentage_delta), {
              signDisplay: "exceptZero",
              maximumFractionDigits: 2,
            }),
          })}
      </p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <Tabs
          label={t("compare.metric")}
          value={metric}
          onChange={setMetric}
          items={[
            { value: "min", label: t("compare.metricMin") },
            { value: "points", label: t("compare.metricPoints") },
          ]}
        />
        <div className="flex flex-wrap items-center gap-4">
          {pinnedLetter && (
            <Button variant="secondary" size="sm" icon="close" onClick={() => onPin(null)}>
              {t("compare.unpin", { letter: pinnedLetter })}
            </Button>
          )}
          <Switch
            label={t("compare.changedOnly")}
            checked={changedOnly}
            onChange={setChangedOnly}
            className="text-body-sm"
          />
        </div>
      </div>

      <ul className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6">
        <AnimatePresence mode="popLayout" initial={false}>
          {shown.map((row) => {
            const isFloor = row.letter === floorLetter;
            const active = activeLetter === row.letter;
            const pinned = pinnedLetter === row.letter;
            return (
              <m.li
                key={row.letter}
                layout
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: DURATION.small, ease: EASE.out }}
                className="min-w-0"
              >
                <button
                  type="button"
                  aria-pressed={pinned}
                  onClick={() => onPin(pinned ? null : row.letter)}
                  onPointerEnter={() => onActiveLetter(row.letter)}
                  onPointerLeave={() => onActiveLetter(null)}
                  onFocus={() => onActiveLetter(row.letter)}
                  onBlur={() => onActiveLetter(null)}
                  className={cn(
                    "pressable block w-full rounded-lg border p-3 text-start transition-colors duration-150",
                    pinned || active
                      ? "border-primary/50 bg-primary-fixed/50"
                      : isFloor
                        ? "border-primary/30 bg-primary-fixed/40"
                        : "border-transparent hover:bg-surface-container-low",
                  )}
                >
                  <span className="flex items-baseline justify-between gap-2 text-label-md">
                    <span
                      className={cn("font-medium", isFloor ? "text-primary" : "text-on-surface")}
                    >
                      {t(isFloor ? "compare.letterFloor" : "compare.letter", {
                        letter: row.letter,
                      })}
                    </span>
                    {row.delta !== null && (
                      <span
                        className={cn(
                          "tabular-nums",
                          row.delta === 0 ? "text-on-surface-variant" : "font-medium text-primary",
                        )}
                      >
                        {t(metric === "min" ? "compare.delta" : "compare.deltaPoints", {
                          value: formatNumber(row.delta, {
                            signDisplay: "exceptZero",
                            maximumFractionDigits: 2,
                          }),
                        })}
                      </span>
                    )}
                  </span>
                  <span className="mt-2 flex flex-col gap-1">
                    {row.values.map((value, i) => (
                      <span
                        key={value.bylaw_id}
                        role="img"
                        aria-label={`${bylawName(t, value.bylaw_code)}: ${fmt(value[valueKey])}`}
                        className="block h-2 overflow-hidden rounded-full bg-surface-container-high"
                      >
                        <m.span
                          className={cn("block h-full rounded-full", BAR_TONES[i])}
                          initial={{ width: 0 }}
                          animate={{ width: `${(Number(value[valueKey]) / barMax) * 100}%` }}
                          transition={SPRING.snappy}
                        />
                      </span>
                    ))}
                  </span>
                  <span className="mt-1.5 flex justify-between text-label-sm tabular-nums">
                    {row.values.map((value, i) => (
                      <span
                        key={value.bylaw_id}
                        className={
                          i === row.values.length - 1
                            ? "font-medium text-primary"
                            : "font-normal text-on-surface-variant"
                        }
                      >
                        {fmt(value[valueKey])}
                      </span>
                    ))}
                  </span>
                </button>
              </m.li>
            );
          })}
        </AnimatePresence>
        {changedOnly && shown.length === 0 && (
          <li className="col-span-full rounded-lg bg-surface-container-low p-4 text-body-sm text-on-surface-variant">
            {t("compare.noChanges")}
          </li>
        )}
        <m.li
          layout
          className="rounded-lg border border-outline-variant/70 bg-surface-container-low p-3"
        >
          <p className="flex items-center gap-1.5 text-label-md font-medium text-on-surface">
            <Icon
              name={summary.grade_points_consistent ? "check_circle" : "warning"}
              size={16}
              className={summary.grade_points_consistent ? "text-success" : "text-warning"}
            />
            {t("compare.qpTitle")}
          </p>
          <p className="mt-1 text-body-sm text-on-surface-variant">
            {t(summary.grade_points_consistent ? "compare.qpConsistent" : "compare.qpDiffers")}
          </p>
        </m.li>
      </ul>
    </Card>
  );
}
