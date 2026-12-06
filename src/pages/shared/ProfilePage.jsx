import { useId, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Avatar, Badge, Button, Card, Icon } from "@/components/ui";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import { useToast } from "@/hooks/useToast";
import { ChangePasswordDialog } from "@/features/auth/ChangePasswordDialog";
import { SESSION_QUERY_KEY, toSessionUser } from "@/features/auth/session";
import { authApi } from "@/services/api/auth";
import { studentApi } from "@/services/api/student/student";
import { cn } from "@/utils/cn";

export default function ProfilePage() {
  const { t, i18n } = useTranslation(["profile", "common"]);
  useDocumentTitle(t("meta.title"));
  const { user, signOut } = useAuth();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const toast = useToast();
  const queryClient = useQueryClient();
  const role = user?.role || "student";
  const {
    data: studentAcademicData,
    isLoading: isStudentAcademicLoading,
    isError: isStudentAcademicError,
    refetch: refetchStudentAcademic,
  } = useQuery({
    queryKey: ["student", "academic-data"],
    queryFn: studentApi.academicData,
    enabled: user?.role === "student",
  });

  const currentLang = (i18n.resolvedLanguage || "en").startsWith("ar") ? "ar" : "en";

  // Form editable state (draft overrides session values until saved or reset)
  const [fullNameDraft, setFullNameDraft] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);

  const fullName = fullNameDraft ?? user?.displayName ?? user?.username ?? "";
  const studentProfile = studentAcademicData?.profile;

  // Resolved institutional identifier
  const identifierInfo = useMemo(() => {
    if (role === "student") {
      return {
        label: t("fields.studentId"),
        value: studentProfile?.university_id || "—",
      };
    }
    return {
      label: t("fields.staffCode"),
      value: user?.staffCode || "—",
    };
  }, [role, studentProfile?.university_id, user?.staffCode, t]);

  const roleBadgeTone = useMemo(() => {
    switch (role) {
      case "admin":
        return "danger";
      case "coordinator":
        return "info";
      case "advisor":
        return "success";
      default:
        return "primary";
    }
  }, [role]);

  const academicTag = useMemo(() => {
    switch (role) {
      case "student":
        return t("identity.registered");
      case "admin":
        return t("identity.adminScope");
      default:
        return t("identity.tenured");
    }
  }, [role, t]);

  const handleLanguageSelect = (newLang) => {
    if (newLang !== currentLang) {
      i18n.changeLanguage(newLang);
    }
  };

  const handleThemeSelect = (newTheme) => {
    if (newTheme !== theme) {
      setTheme(newTheme);
    }
  };

  const handleReset = () => {
    setFullNameDraft(null);
  };

  const handleSave = async (e) => {
    e?.preventDefault?.();
    const trimmedName = fullNameDraft?.trim();
    if (fullNameDraft !== null && !trimmedName) {
      toast.error(t("actions.fullNameRequired"));
      return;
    }

    setIsSaving(true);
    try {
      const changes = {
        preferred_language: currentLang,
        // The API stores light or dark; "system" is saved as what it shows now.
        preferred_theme: resolvedTheme,
      };
      if (trimmedName) changes.full_name = trimmedName;

      const { user: updatedUser } = await authApi.saveOnboarding(changes);
      if (!updatedUser) throw new Error(t("actions.errorToast"));
      queryClient.setQueryData(SESSION_QUERY_KEY, toSessionUser(updatedUser));
      setFullNameDraft(null);
      toast.success(t("actions.successToast"));
    } catch (error) {
      toast.error(error?.message || t("actions.errorToast"));
    } finally {
      setIsSaving(false);
    }
  };

  const fullNameId = useId();
  const usernameId = useId();
  const idFieldId = useId();
  const programId = useId();
  const unavailable = t("roles.student.notAvailable");
  const standing = studentAcademicData?.summary?.standing;
  const standingLabel = standing
    ? t(`roles.student.standings.${standing}`, {
        defaultValue: standing.replaceAll("_", " "),
      })
    : unavailable;
  const bylaw = studentProfile?.bylaw_code
    ? t(`roles.student.bylaws.${studentProfile.bylaw_code}`, {
        defaultValue: studentProfile.bylaw_code.replaceAll("_", " "),
      })
    : null;
  const cohortValue =
    [studentProfile?.cohort_year, bylaw].filter(Boolean).join(" · ") || unavailable;
  const creditsValue =
    studentAcademicData?.summary?.credits_passed != null &&
    studentAcademicData?.summary?.graduation_credits != null
      ? t("roles.student.creditHoursValue", {
          passed: studentAcademicData.summary.credits_passed,
          total: studentAcademicData.summary.graduation_credits,
        })
      : unavailable;
  const programValue =
    [studentProfile?.program_name, studentProfile?.track_name].filter(Boolean).join(" · ") ||
    unavailable;
  const pathsValue =
    [studentProfile?.english_path, studentProfile?.math_path]
      .filter(Boolean)
      .map((path) => t(`roles.student.paths.${path}`, { defaultValue: path.replaceAll("_", " ") }))
      .join(" · ") || unavailable;

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 pb-12">
      {/* 1. Academic Header Context & Meta */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-label-sm text-on-surface-variant">
            <span>
              {t("meta.directory")} · {identifierInfo.label} #{identifierInfo.value}
            </span>
          </div>
          <h1 className="font-serif text-headline-xl font-medium text-on-surface">
            {t("meta.title")}
          </h1>
          <p className="mt-1 text-body-md text-on-surface-variant">{t("meta.subtitle")}</p>
        </div>

        {/* Account session status */}
        <div className="flex items-center gap-3 rounded-lg border border-outline-variant/70 bg-surface-container-low px-4 py-2.5 shadow-sm">
          <Icon name="verified_user" size={24} className="text-primary" />
          <div className="flex flex-col">
            <span className="text-label-sm font-medium text-on-surface">
              {t("meta.accountActive")}
            </span>
            <span className="text-body-xs text-on-surface-variant">{t("meta.accountSource")}</span>
          </div>
        </div>
      </div>

      {/* 2. Main Profile Form Card */}
      <Card className="p-6 sm:p-8">
        <form onSubmit={handleSave} className="space-y-6">
          {/* Identity Summary Row */}
          <div className="flex items-center gap-4 border-b border-outline-variant/60 pb-6">
            <div className="relative">
              <Avatar name={fullName || user?.displayName || "NU"} size="lg" strong />
              <div
                className="absolute -bottom-1 -end-1 flex size-5 items-center justify-center rounded-full bg-primary text-on-primary shadow-sm"
                title={t("identity.memberAccount")}
              >
                <Icon name="school" size={13} />
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate font-serif text-headline-md font-medium text-on-surface">
                  {fullName || user?.displayName || "Nile User"}
                </h2>
                <Badge tone={roleBadgeTone}>
                  {t(`common:roles.${role}`, {
                    defaultValue: role.charAt(0).toUpperCase() + role.slice(1),
                  })}
                </Badge>
                <Badge tone="neutral">{academicTag}</Badge>
              </div>
              <p className="mt-0.5 truncate text-body-sm text-on-surface-variant">
                {t("identity.faculty")} · {t("identity.department")}
              </p>
            </div>
          </div>

          {/* Form Fields Grid */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* Full Name */}
            <div className="flex flex-col gap-1.5 md:col-span-2">
              <label htmlFor={fullNameId} className="text-label-md font-medium text-on-surface">
                {t("fields.fullName")}
              </label>
              <div className="relative">
                <input
                  id={fullNameId}
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullNameDraft(e.target.value)}
                  className="h-10 w-full rounded-md border border-outline-variant bg-surface-container-lowest px-3 ps-10 text-body-md text-on-surface transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
                <Icon
                  name="person"
                  size={20}
                  className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-on-surface-variant"
                />
              </div>
              <p className="text-body-xs text-on-surface-variant">{t("fields.fullNameHint")}</p>
            </div>

            {/* University Email (Read-only) */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor={usernameId} className="text-label-md font-medium text-on-surface">
                {t("fields.username")}
              </label>
              <div className="relative">
                <input
                  id={usernameId}
                  type="text"
                  readOnly
                  value={user?.username || "—"}
                  className="h-10 w-full cursor-not-allowed rounded-md border border-outline-variant bg-surface-container-low px-3 ps-10 text-body-md text-on-surface-variant"
                />
                <Icon
                  name="person"
                  size={20}
                  className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-on-surface-variant"
                />
              </div>
              <p className="text-body-xs text-on-surface-variant">{t("fields.usernameHint")}</p>
            </div>

            {/* Institutional Identifier (Read-only) */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor={idFieldId} className="text-label-md font-medium text-on-surface">
                {identifierInfo.label}
              </label>
              <div className="relative">
                <input
                  id={idFieldId}
                  type="text"
                  readOnly
                  value={identifierInfo.value}
                  className="h-10 w-full cursor-not-allowed rounded-md border border-outline-variant bg-surface-container-low px-3 ps-10 font-mono text-body-md font-medium text-on-surface"
                />
                <Icon
                  name="badge"
                  size={20}
                  className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-on-surface-variant"
                />
              </div>
              <p className="text-body-xs text-on-surface-variant">{t("fields.identifierHint")}</p>
            </div>

            {/* Academic Department (Read-only) */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor={programId} className="text-label-md font-medium text-on-surface">
                {t("fields.program")}
              </label>
              <div className="relative">
                <input
                  id={programId}
                  type="text"
                  readOnly
                  value={role === "student" ? studentProfile?.program_name || "—" : "—"}
                  className="h-10 w-full cursor-not-allowed rounded-md border border-outline-variant bg-surface-container-low px-3 ps-10 text-body-md text-on-surface-variant"
                />
                <Icon
                  name="domain"
                  size={20}
                  className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-on-surface-variant"
                />
              </div>
              <p className="text-body-xs text-on-surface-variant">
                {role === "student" ? studentProfile?.track_name || unavailable : unavailable}
              </p>
            </div>
          </div>

          {/* System Role & Permissions (Read-only Governance Specification) */}
          <div className="space-y-1.5 rounded-lg border border-outline-variant/60 bg-surface-container-low/60 p-4">
            <div className="flex items-center justify-between">
              <span className="text-label-md font-medium text-on-surface">{t("fields.role")}</span>
              <Badge tone={roleBadgeTone} icon="lock">
                {role === "student" ? t("fields.restricted") : t("fields.verified")}
              </Badge>
            </div>
            <div className="flex items-center gap-2 pt-1 text-body-md text-on-surface">
              <Icon name="verified" size={18} className="text-primary" />
              <span className="font-medium">
                {t(`common:roles.${role}`, {
                  defaultValue: role.charAt(0).toUpperCase() + role.slice(1),
                })}{" "}
                — {academicTag}
              </span>
            </div>
            <p className="flex items-center gap-1.5 pt-1 text-body-xs text-on-surface-variant">
              <Icon name="info" size={15} />
              <span>{t("fields.roleDesc")}</span>
            </p>
          </div>

          {/* 3. Curriculum Interface Language Preference */}
          <div className="space-y-2 pt-2">
            <label className="block text-label-md font-medium text-on-surface">
              {t("preferences.langTitle")}
            </label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {/* English */}
              <button
                type="button"
                onClick={() => handleLanguageSelect("en")}
                className={cn(
                  "pressable flex items-center justify-between rounded-lg border p-4 text-start",
                  currentLang === "en"
                    ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary"
                    : "border-outline-variant bg-surface-container-low hover:border-outline",
                )}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      "flex size-4 items-center justify-center rounded-full border",
                      currentLang === "en"
                        ? "border-primary bg-primary text-on-primary"
                        : "border-outline",
                    )}
                  >
                    {currentLang === "en" && (
                      <span className="size-1.5 rounded-full bg-on-primary" />
                    )}
                  </span>
                  <div>
                    <div className="text-label-md font-medium text-on-surface">
                      {t("preferences.enOption")}
                    </div>
                    <div className="text-body-xs text-on-surface-variant">
                      {t("preferences.enDesc")}
                    </div>
                  </div>
                </div>
                <span className="rounded bg-surface-container px-2 py-0.5 font-mono text-label-sm text-on-surface-variant">
                  LTR
                </span>
              </button>

              {/* Arabic */}
              <button
                type="button"
                onClick={() => handleLanguageSelect("ar")}
                className={cn(
                  "pressable flex items-center justify-between rounded-lg border p-4 text-start",
                  currentLang === "ar"
                    ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary"
                    : "border-outline-variant bg-surface-container-low hover:border-outline",
                )}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      "flex size-4 items-center justify-center rounded-full border",
                      currentLang === "ar"
                        ? "border-primary bg-primary text-on-primary"
                        : "border-outline",
                    )}
                  >
                    {currentLang === "ar" && (
                      <span className="size-1.5 rounded-full bg-on-primary" />
                    )}
                  </span>
                  <div>
                    <div className="text-label-md font-medium text-on-surface font-sans">
                      {t("preferences.arOption")}
                    </div>
                    <div className="text-body-xs text-on-surface-variant">
                      {t("preferences.arDesc")}
                    </div>
                  </div>
                </div>
                <span className="rounded bg-surface-container px-2 py-0.5 font-mono text-label-sm text-on-surface-variant">
                  RTL
                </span>
              </button>
            </div>
          </div>

          {/* 4. Workspace Visual Theme Preference */}
          <div className="space-y-2 pt-2">
            <label className="block text-label-md font-medium text-on-surface">
              {t("preferences.themeTitle")}
            </label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {/* Light Theme */}
              <button
                type="button"
                onClick={() => handleThemeSelect("light")}
                className={cn(
                  "pressable flex flex-col rounded-lg border p-4 text-start",
                  theme === "light"
                    ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary"
                    : "border-outline-variant bg-surface-container-low hover:border-outline",
                )}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Icon name="light_mode" size={18} className="text-primary" />
                    <span className="text-label-md font-medium text-on-surface">
                      {t("preferences.themeLight")}
                    </span>
                  </div>
                  {theme === "light" ? (
                    <Icon name="check_circle" size={18} className="text-primary" />
                  ) : (
                    <span className="size-4 rounded-full border border-outline" />
                  )}
                </div>
                <p className="mt-1 text-body-xs text-on-surface-variant">
                  {t("preferences.themeLightDesc")}
                </p>
                <div className="mt-3 flex items-center gap-2 border-t border-outline-variant/60 pt-2">
                  <div className="flex items-center gap-1.5">
                    <span className="size-4 rounded bg-[#021F94]" title="Primary #021F94" />
                    <span
                      className="size-4 rounded border border-outline-variant bg-[#F5F2F3]"
                      title="Surface Canvas #F5F2F3"
                    />
                  </div>
                  <span className="ms-auto font-mono text-body-xs text-on-surface-variant">
                    #021F94 / #F5F2F3
                  </span>
                </div>
              </button>

              {/* Dark Theme */}
              <button
                type="button"
                onClick={() => handleThemeSelect("dark")}
                className={cn(
                  "pressable flex flex-col rounded-lg border p-4 text-start",
                  theme === "dark"
                    ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary"
                    : "border-outline-variant bg-surface-container-low hover:border-outline",
                )}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Icon name="dark_mode" size={18} className="text-primary" />
                    <span className="text-label-md font-medium text-on-surface">
                      {t("preferences.themeDark")}
                    </span>
                  </div>
                  {theme === "dark" ? (
                    <Icon name="check_circle" size={18} className="text-primary" />
                  ) : (
                    <span className="size-4 rounded-full border border-outline" />
                  )}
                </div>
                <p className="mt-1 text-body-xs text-on-surface-variant">
                  {t("preferences.themeDarkDesc")}
                </p>
                <div className="mt-3 flex items-center gap-2 border-t border-outline-variant/60 pt-2">
                  <div className="flex items-center gap-1.5">
                    <span className="size-4 rounded bg-[#6B8CFF]" title="Dark Accent #6B8CFF" />
                    <span className="size-4 rounded bg-[#080D1F]" title="Dark Canvas #080D1F" />
                  </div>
                  <span className="ms-auto font-mono text-body-xs text-on-surface-variant">
                    #6B8CFF / #080D1F
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* 5. Role-Specific Academic Context Card */}
          <div className="rounded-xl border border-outline-variant/70 bg-surface-container-low p-5">
            {role === "student" && (
              <div className="space-y-4" aria-busy={isStudentAcademicLoading}>
                <div className="flex items-center gap-2 text-label-lg font-medium text-on-surface">
                  <Icon name="school" size={20} className="text-primary" />
                  <span>{t("roles.student.title")}</span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-outline-variant/60 bg-surface-container-lowest p-3">
                    <div className="text-body-xs text-on-surface-variant">
                      {t("roles.student.standing")}
                    </div>
                    <div className="mt-0.5 text-label-md font-medium text-on-surface">
                      {standingLabel}
                    </div>
                  </div>
                  <div className="rounded-lg border border-outline-variant/60 bg-surface-container-lowest p-3">
                    <div className="text-body-xs text-on-surface-variant">
                      {t("roles.student.cohort")}
                    </div>
                    <div className="mt-0.5 text-label-md font-medium text-on-surface">
                      {cohortValue}
                    </div>
                  </div>
                  <div className="rounded-lg border border-outline-variant/60 bg-surface-container-lowest p-3">
                    <div className="text-body-xs text-on-surface-variant">
                      {t("roles.student.creditHours")}
                    </div>
                    <div className="mt-0.5 text-label-md font-medium text-on-surface">
                      {creditsValue}
                    </div>
                  </div>
                  <div className="rounded-lg border border-outline-variant/60 bg-surface-container-lowest p-3">
                    <div className="text-body-xs text-on-surface-variant">
                      {t("roles.student.program")}
                    </div>
                    <div className="mt-0.5 text-label-md font-medium text-on-surface">
                      {programValue}
                    </div>
                  </div>
                  <div className="rounded-lg border border-outline-variant/60 bg-surface-container-lowest p-3 sm:col-span-2">
                    <div className="text-body-xs text-on-surface-variant">
                      {t("roles.student.path")}
                    </div>
                    <div className="mt-0.5 text-label-md font-medium text-on-surface">
                      {pathsValue}
                    </div>
                  </div>
                </div>
                {isStudentAcademicError && (
                  <p
                    role="alert"
                    className="flex items-center justify-between gap-3 text-body-sm text-error"
                  >
                    <span>{t("roles.student.academicDataError")}</span>
                    <button
                      type="button"
                      onClick={() => refetchStudentAcademic()}
                      className="font-medium underline"
                    >
                      {t("actions.retry")}
                    </button>
                  </p>
                )}
              </div>
            )}
          </div>

          {/* 6. Form Actions Footer */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-outline-variant/70 pt-5">
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" variant="primary" icon="save" loading={isSaving}>
                {isSaving ? t("actions.saving") : t("actions.save")}
              </Button>
              <Button type="button" variant="secondary" onClick={handleReset} disabled={isSaving}>
                {t("actions.cancel")}
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="secondary"
                icon="lock_reset"
                onClick={() => setPasswordOpen(true)}
              >
                {t("actions.changePassword")}
              </Button>
              <Button
                type="button"
                variant="ghost"
                icon="logout"
                onClick={signOut}
                className="text-error hover:bg-error-container/20"
              >
                {t("actions.signOut")}
              </Button>
            </div>
          </div>
        </form>
      </Card>

      {/* 7. Institutional Governance & Compliance Audit Notice */}
      <Card className="border-primary/20 bg-surface-container-low p-5">
        <div className="flex items-start gap-4">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon name="policy" size={22} />
          </div>
          <div className="space-y-1">
            <h3 className="text-label-md font-medium text-on-surface">{t("compliance.title")}</h3>
            <p className="text-body-sm text-on-surface-variant">{t("compliance.text")}</p>
          </div>
        </div>
      </Card>
      <ChangePasswordDialog open={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </div>
  );
}
