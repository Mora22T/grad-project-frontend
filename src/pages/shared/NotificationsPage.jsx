import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import * as m from "motion/react-m";
import {
  Badge,
  Button,
  Dialog,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
  Skeleton,
} from "@/components/ui";
import {
  useDismissNotification,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from "@/features/notifications/useNotifications";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import {
  getNotificationParamLabel,
  getLocalizedNotification,
  getVisibleNotificationParams,
} from "@/features/notifications/localizeNotification";
import { SPRING } from "@/motion/tokens";
import { cn } from "@/utils/cn";
import { formatRelativeTime } from "@/utils/format";

const PAGE_SIZE = 10;

/**
 * Returns icon name and color classes based on notification type and severity.
 */
function getNotificationVisuals(item) {
  if (item.severity === "action_required") {
    return {
      icon: "warning_amber",
      bgClass: "bg-warning-container text-on-warning-container",
      statusBadge: "actionRequired",
      badgeTone: "warning",
    };
  }
  if (item.severity === "warning") {
    return {
      icon: "warning",
      bgClass: "bg-warning-container text-on-warning-container",
      statusBadge: "pendingReview",
      badgeTone: "warning",
    };
  }
  if (item.severity === "success") {
    return {
      icon: "check_circle",
      bgClass: "bg-success-container text-on-success-container",
      statusBadge: "savedActive",
      badgeTone: "success",
    };
  }
  if (item.type === "account") {
    return {
      icon: "person",
      bgClass: "bg-secondary-container text-on-secondary-container",
      statusBadge: "information",
      badgeTone: "neutral",
    };
  }
  if (item.type === "forecast_ready") {
    return {
      icon: "timeline",
      bgClass: "bg-secondary-container text-on-secondary-container",
      statusBadge: "pendingReview",
      badgeTone: "warning",
    };
  }
  return {
    icon: "info",
    bgClass: "bg-surface-container-high text-primary dark:bg-surface-container-highest",
    statusBadge: "information",
    badgeTone: "neutral",
  };
}

/**
 * Action button label based on type
 */
function getActionLabel(item, t) {
  switch (item.type) {
    case "forecast_ready":
      return t("notifications:actions.forecast_ready");
    case "account":
      return t("notifications:actions.account");
    case "import_finished":
      return t("notifications:actions.import_finished");
    case "data_gap":
      return t("notifications:actions.data_gap");
    case "advising_request":
      return t("notifications:actions.advising_request");
    case "student_alert":
      return t("notifications:actions.student_alert");
    case "offering_update":
      return t("notifications:actions.offering_update");
    case "decision_saved":
    case "offering_decision":
      return t("notifications:actions.decision_saved");
    default:
      return item.link
        ? t("notifications:actions.openRecord")
        : t("notifications:actions.viewDetails");
  }
}

export default function NotificationsPage() {
  const { t } = useTranslation(["notifications", "common"]);
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [activeFilter, setActiveFilter] = useState("all"); // 'all', 'unread', 'action_required', 'read'
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [selectedNotification, setSelectedNotification] = useState(null);
  const [preferencesOpen, setPreferencesOpen] = useState(false);

  const query = useMemo(
    () => ({
      q: searchQuery.trim() || undefined,
      severity: activeFilter === "action_required" ? "warning,action_required" : undefined,
      is_read: activeFilter === "unread" ? false : activeFilter === "read" ? true : undefined,
      page,
      page_size: PAGE_SIZE,
    }),
    [activeFilter, page, searchQuery],
  );
  const { data, isLoading, isError, error, refetch } = useNotifications(query);
  const markReadMutation = useMarkNotificationRead();
  const markAllReadMutation = useMarkAllNotificationsRead();
  const dismissMutation = useDismissNotification();

  const filteredItems = data?.items ?? [];
  const total = data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const unreadCount = data?.unread_count ?? 0;
  const role = user?.role ?? "student";

  const stats = useMemo(() => {
    const unread = unreadCount;
    const actionRequired = data?.action_required_count ?? 0;
    const countsByType = data?.counts_by_type ?? {};

    let thirdStat;
    let thirdStatIcon;

    if (role === "admin") {
      const dataGaps = countsByType.data_gap ?? 0;
      thirdStat = String(dataGaps);
      thirdStatIcon = "verified";
    } else if (role === "coordinator") {
      thirdStat = String(data?.conflict_count ?? 0);
      thirdStatIcon = "rule";
    } else if (role === "advisor") {
      const followUps = countsByType.student_alert ?? 0;
      thirdStat = String(followUps);
      thirdStatIcon = "assignment_ind";
    } else {
      const courseUpdates =
        (countsByType.offering_update ?? 0) +
        (countsByType.course_update ?? 0) +
        (countsByType.offering_decision ?? 0);
      thirdStat = String(courseUpdates);
      thirdStatIcon = "school";
    }

    return {
      unread,
      actionRequired,
      thirdStat,
      thirdStatIcon,
    };
  }, [data?.action_required_count, data?.conflict_count, data?.counts_by_type, role, unreadCount]);

  const returnToPreviousPageIfLastItem = () => {
    if (page > 1 && filteredItems.length === 1) setPage(page - 1);
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllReadMutation.mutateAsync();
      setPage(1);
      toast.success(t("notifications:allRead"));
    } catch {
      toast.error(t("common:error", "An error occurred"));
    }
  };

  const handleMarkSingleRead = async (item, e) => {
    e?.stopPropagation?.();
    if (item.is_read) return;
    try {
      await markReadMutation.mutateAsync(item.id);
      if (activeFilter === "unread") returnToPreviousPageIfLastItem();
    } catch {
      toast.error(t("common:error", "An error occurred"));
    }
  };

  const handleDismiss = async (item, e) => {
    e?.stopPropagation?.();
    try {
      await dismissMutation.mutateAsync(item.id);
      returnToPreviousPageIfLastItem();
      if (selectedNotification?.id === item.id) {
        setSelectedNotification(null);
      }
      toast.info(t("notifications:dismiss"));
    } catch {
      toast.error(t("common:error", "An error occurred"));
    }
  };

  const handleItemClick = async (item) => {
    if (!item.is_read) {
      try {
        await markReadMutation.mutateAsync(item.id);
        if (activeFilter === "unread") returnToPreviousPageIfLastItem();
      } catch {
        toast.error(t("common:error", "An error occurred"));
      }
    }
    if (item.link) {
      navigate(item.link);
    } else {
      setSelectedNotification(item);
    }
  };

  const handleOpenLink = async (item, event) => {
    event.stopPropagation();
    if (!item.is_read) {
      try {
        await markReadMutation.mutateAsync(item.id);
        if (activeFilter === "unread") returnToPreviousPageIfLastItem();
      } catch {
        toast.error(t("common:error", "An error occurred"));
      }
    }
    navigate(item.link);
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 py-4 sm:py-6">
      {/* Top Action & Context Header */}
      <div className="flex flex-col justify-between gap-4 pb-2 sm:flex-row sm:items-end">
        <div className="flex flex-col">
          <div className="mb-1 flex items-center gap-2">
            <span className="text-label-sm font-medium text-secondary">
              {t(`notifications:roles.${role}.stream`)}
            </span>
            <span className="size-1.5 rounded-full bg-secondary" />
            <span className="text-body-xs font-medium text-on-surface-variant">
              {t(`notifications:roles.${role}.engine`)}
            </span>
          </div>
          <h1 className="font-serif text-headline-lg font-medium tracking-tight text-on-surface">
            {t("notifications:title")}
          </h1>
          <p className="mt-1 text-body-md text-on-surface-variant">
            {t(`notifications:roles.${role}.subtitle`)}
          </p>
        </div>

        {/* Quick Utilities */}
        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="tonal"
            size="sm"
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0 || markAllReadMutation.isPending}
            className="flex items-center gap-1.5"
          >
            <Icon name="done_all" size={16} />
            <span>{t("notifications:markAllAsRead")}</span>
          </Button>
          <IconButton
            icon="tune"
            label={t("notifications:preferences")}
            onClick={() => setPreferencesOpen(true)}
            className="rounded-lg bg-surface-container hover:bg-surface-container-high"
          />
        </div>
      </div>

      {/* Metrics Strip */}
      {!isError && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {/* Card 1: Unread */}
          <div className="flex items-center justify-between rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-3.5 shadow-sm">
            <div className="flex flex-col">
              <span className="text-label-sm text-on-surface-variant">
                {t(`notifications:roles.${role}.card1`)}
              </span>
              <span className="mt-0.5 font-serif text-headline-md font-medium text-on-surface">
                {isLoading ? <Skeleton className="h-7 w-10" /> : stats.unread}
              </span>
            </div>
            <div className="grid size-9 place-items-center rounded-lg bg-secondary-container text-on-secondary-container">
              <Icon name="notifications_active" size={20} />
            </div>
          </div>

          {/* Card 2: Action Required / Pending */}
          <div className="flex items-center justify-between rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-3.5 shadow-sm">
            <div className="flex flex-col">
              <span className="text-label-sm text-on-surface-variant">
                {t(`notifications:roles.${role}.card2`)}
              </span>
              <span className="mt-0.5 font-serif text-headline-md font-medium text-on-surface">
                {isLoading ? <Skeleton className="h-7 w-10" /> : stats.actionRequired}
              </span>
            </div>
            <div className="grid size-9 place-items-center rounded-lg bg-warning-container text-on-warning-container">
              <Icon name="schedule" size={20} />
            </div>
          </div>

          {/* Card 3: Role Specific Metric */}
          <div className="flex items-center justify-between rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-3.5 shadow-sm">
            <div className="flex flex-col">
              <span className="text-label-sm text-on-surface-variant">
                {t(`notifications:roles.${role}.card3`)}
              </span>
              <span className="mt-0.5 font-serif text-headline-md font-medium text-on-surface">
                {isLoading ? <Skeleton className="h-7 w-10" /> : stats.thirdStat}
              </span>
            </div>
            <div className="grid size-9 place-items-center rounded-lg bg-secondary-container text-on-secondary-container">
              <Icon name={stats.thirdStatIcon} size={20} />
            </div>
          </div>
        </div>
      )}

      {/* Notifications Card */}
      <div className="flex flex-col overflow-hidden rounded-xl border border-outline-variant/60 bg-surface-container-lowest shadow-sm">
        {/* Card Header with count & filter bar */}
        <div className="flex flex-col justify-between gap-3 border-b border-outline-variant/60 bg-surface-container/60 px-4 py-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <span className="text-label-sm font-medium text-secondary">
              {t("notifications:recentEntries")} ({total})
            </span>
            {unreadCount > 0 && <span className="size-2 rounded-full bg-primary-container" />}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Filter Tabs */}
            <div className="flex items-center rounded-lg bg-surface-container-high/60 p-0.5 text-label-sm font-medium">
              {["all", "unread", "action_required", "read"].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setActiveFilter(tab);
                    setPage(1);
                  }}
                  className={cn(
                    "relative isolate rounded-md px-2.5 py-1 text-xs transition-colors duration-150",
                    activeFilter === tab
                      ? "font-medium text-on-surface"
                      : "text-on-surface-variant hover:text-on-surface",
                  )}
                >
                  {activeFilter === tab && (
                    <m.span
                      layoutId="notifications-filter-pill"
                      aria-hidden="true"
                      transition={SPRING.indicator}
                      className="absolute inset-0 -z-10 rounded-md bg-surface-container-lowest shadow-xs"
                    />
                  )}
                  {t(`notifications:filters.${tab}`)}
                </button>
              ))}
            </div>

            {/* Simple Search Input */}
            <div className="relative flex items-center">
              <Icon
                name="search"
                size={16}
                className="pointer-events-none absolute start-2 text-on-surface-variant"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder={t("notifications:searchPlaceholder")}
                className="h-7 w-36 rounded-md border border-outline-variant/60 bg-surface-container-lowest ps-7 pe-2 text-xs text-on-surface placeholder:text-on-surface-variant/70 transition-[width,border-color] duration-200 ease-[var(--ease-out)] focus:w-48 focus:border-primary focus:outline-none sm:w-44"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setPage(1);
                  }}
                  className="absolute end-1.5 text-on-surface-variant hover:text-on-surface"
                >
                  <Icon name="close" size={14} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Content Area */}
        {isLoading ? (
          <div className="space-y-4 p-5">
            {[1, 2, 3].map((n) => (
              <div key={n} className="flex gap-4">
                <Skeleton className="size-8 shrink-0 rounded-lg" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-3 w-3/4" />
                </div>
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="p-6">
            <ErrorState error={error} onRetry={refetch} />
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon="notifications_off"
              title={
                searchQuery || activeFilter !== "all"
                  ? t("notifications:empty.filteredTitle")
                  : t("notifications:empty.title")
              }
              description={
                searchQuery || activeFilter !== "all"
                  ? t("notifications:empty.filteredBody")
                  : t("notifications:empty.body")
              }
              action={
                (searchQuery || activeFilter !== "all") && (
                  <Button
                    variant="tonal"
                    size="sm"
                    onClick={() => {
                      setActiveFilter("all");
                      setSearchQuery("");
                      setPage(1);
                    }}
                  >
                    {t("notifications:empty.reset")}
                  </Button>
                )
              }
            />
          </div>
        ) : (
          <div key={activeFilter} className="fade-swap divide-y divide-outline-variant/40">
            {filteredItems.map((item) => {
              const visuals = getNotificationVisuals(item);
              const actionLabel = getActionLabel(item, t);
              const { title: locTitle, body: locBody } = getLocalizedNotification(item, t);
              const visibleParams = getVisibleNotificationParams(item.params);

              return (
                <div
                  key={item.id}
                  onClick={() => handleItemClick(item)}
                  className={cn(
                    "group relative flex cursor-pointer items-start gap-3.5 px-4 py-3.5 transition-colors duration-150 hover:bg-surface-container-low/60",
                    !item.is_read && "bg-surface-container-lowest/80 font-medium",
                  )}
                >
                  {/* Category icon */}
                  <div className="shrink-0 pt-0.5">
                    <div
                      className={cn("grid size-7 place-items-center rounded-lg", visuals.bgClass)}
                    >
                      <Icon name={visuals.icon} size={17} />
                    </div>
                  </div>

                  {/* Body & metadata */}
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-col justify-between gap-1 sm:flex-row sm:items-center">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-label-lg font-medium text-on-surface transition-colors group-hover:text-primary">
                          {locTitle}
                        </h2>
                        {!item.is_read && (
                          <span
                            title={t("notifications:unread")}
                            className="size-2 rounded-full bg-primary-container"
                          />
                        )}
                        <Badge tone={visuals.badgeTone} className="h-5 px-1.5 text-xs font-medium">
                          {t(`notifications:status.${visuals.statusBadge}`)}
                        </Badge>
                      </div>
                      <span className="shrink-0 text-body-xs text-on-surface-variant">
                        {formatRelativeTime(item.created_at)}
                      </span>
                    </div>

                    <p className="text-body-sm leading-relaxed text-on-surface-variant">
                      {locBody}
                    </p>

                    {/* Metadata chips */}
                    {Object.keys(visibleParams).length > 0 && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {Object.entries(visibleParams).map(([key, value]) => (
                          <span
                            key={key}
                            className="rounded bg-surface-container px-2 py-0.5 font-mono text-body-xs text-on-surface-variant"
                          >
                            {["code", "course"].includes(key)
                              ? String(value)
                              : `${getNotificationParamLabel(key, t)}: ${value}`}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Actions bar */}
                    <div className="mt-2.5 flex items-center gap-2.5">
                      {item.link ? (
                        <button
                          type="button"
                          onClick={(event) => handleOpenLink(item, event)}
                          className="inline-flex items-center gap-1 rounded bg-primary-container px-2.5 py-1 text-label-sm font-medium text-on-primary transition-colors hover:bg-tertiary-container"
                        >
                          <span>{actionLabel}</span>
                          <Icon name="arrow_forward" size={14} flipRtl />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedNotification(item);
                          }}
                          className="inline-flex items-center gap-1 rounded bg-surface-container px-2.5 py-1 text-label-sm font-medium text-on-surface transition-colors hover:bg-surface-container-high"
                        >
                          <span>{t("notifications:viewDetails")}</span>
                          <Icon name="info" size={14} />
                        </button>
                      )}

                      {!item.is_read && (
                        <button
                          type="button"
                          onClick={(e) => handleMarkSingleRead(item, e)}
                          className="rounded px-2 py-1 text-label-sm text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface"
                        >
                          {t("notifications:markRead")}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={(e) => handleDismiss(item, e)}
                        className="rounded px-2 py-1 text-label-sm text-on-surface-variant transition-colors hover:bg-surface-container hover:text-error"
                      >
                        {t("notifications:dismiss")}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {pageCount > 1 && !isLoading && !isError && (
          <nav
            aria-label={t("notifications:pagination.label")}
            className="flex items-center justify-between border-t border-outline-variant/60 px-4 py-3"
          >
            <Button
              variant="ghost"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              {t("notifications:pagination.previous")}
            </Button>
            <span className="text-label-sm text-on-surface-variant">
              {t("notifications:pagination.page", { page, total: pageCount })}
            </span>
            <Button
              variant="ghost"
              size="sm"
              disabled={page >= pageCount}
              onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
            >
              {t("notifications:pagination.next")}
            </Button>
          </nav>
        )}
      </div>

      {/* Notification Detail Dialog */}
      <Dialog
        open={Boolean(selectedNotification)}
        onClose={() => setSelectedNotification(null)}
        title={t("notifications:details.title")}
      >
        {selectedNotification &&
          (() => {
            const { title: locTitle, body: locBody } = getLocalizedNotification(
              selectedNotification,
              t,
            );
            return (
              <div className="space-y-4">
                <div>
                  <h3 className="font-serif text-headline-sm font-medium text-on-surface">
                    {locTitle}
                  </h3>
                  <p className="mt-1 text-body-xs text-on-surface-variant">
                    {formatRelativeTime(selectedNotification.created_at)}
                  </p>
                </div>

                <p className="text-body-md leading-relaxed text-on-surface">{locBody}</p>

                {Object.keys(getVisibleNotificationParams(selectedNotification.params)).length >
                  0 && (
                  <div className="rounded-lg border border-outline-variant/60 bg-surface-container-low p-3">
                    <span className="text-label-sm font-medium text-on-surface">
                      {t("notifications:details.parameters")}:
                    </span>
                    <dl className="mt-2 space-y-1 text-body-xs text-on-surface-variant">
                      {Object.entries(
                        getVisibleNotificationParams(selectedNotification.params),
                      ).map(([key, value]) => (
                        <div key={key} className="flex flex-wrap gap-2">
                          <dt className="font-medium">{getNotificationParamLabel(key, t)}:</dt>
                          <dd>{String(value)}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    variant="outlined"
                    size="sm"
                    onClick={() => setSelectedNotification(null)}
                  >
                    {t("notifications:details.close")}
                  </Button>
                  {selectedNotification.link && (
                    <Button
                      size="sm"
                      onClick={() => {
                        const link = selectedNotification.link;
                        setSelectedNotification(null);
                        navigate(link);
                      }}
                    >
                      {t("notifications:details.action")}
                    </Button>
                  )}
                </div>
              </div>
            );
          })()}
      </Dialog>

      {/* Notification Preferences Dialog */}
      <Dialog
        open={preferencesOpen}
        onClose={() => setPreferencesOpen(false)}
        title={t("notifications:preferences")}
      >
        <div className="space-y-4 text-body-sm text-on-surface-variant">
          <p>
            {t("notifications:preferencesDesc", {
              username: user?.username,
              role: t(`common:roles.${role}`, role),
            })}
          </p>
          <div className="space-y-3 rounded-lg border border-outline-variant/60 bg-surface-container-low p-3">
            <label className="flex items-center gap-3">
              <input type="checkbox" defaultChecked className="rounded accent-primary" />
              <span>{t("notifications:preferencesOptions.audio")}</span>
            </label>
            <label className="flex items-center gap-3">
              <input type="checkbox" defaultChecked className="rounded accent-primary" />
              <span>{t("notifications:preferencesOptions.conflicts")}</span>
            </label>
            <label className="flex items-center gap-3">
              <input type="checkbox" defaultChecked className="rounded accent-primary" />
              <span>{t("notifications:preferencesOptions.digests")}</span>
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button size="sm" onClick={() => setPreferencesOpen(false)}>
              {t("common:actions.save", "Save")}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
