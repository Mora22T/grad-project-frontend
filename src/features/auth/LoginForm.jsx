import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { Alert, Button, Dialog, Icon } from "@/components/ui";
import { useAuth } from "@/hooks/useAuth";
import { PATHS } from "@/routes/paths";
import { postLoginPath } from "./redirect";

export function LoginForm() {
  const { t } = useTranslation(["auth", "common"]);
  const { signIn, signInWithUniversityId } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState(() => {
    try {
      return localStorage.getItem("acops_remember_email") || "";
    } catch {
      return "";
    }
  });
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(() => {
    try {
      return Boolean(localStorage.getItem("acops_remember_email"));
    } catch {
      return false;
    }
  });
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [adminDialogOpen, setAdminDialogOpen] = useState(false);
  // Students sign in with their university ID and their own password (the first one given to them until they change it); staff with username and password.
  const [mode, setMode] = useState(() =>
    searchParams.get("as") === "student" ? "student" : "staff",
  );
  const [universityId, setUniversityId] = useState("");
  const isStudent = mode === "student";
  const signInError = (error, fallback) =>
    error.code === "STUDENT_STATUS_RESTRICTED"
      ? t("studentStatusRestricted")
      : error.status === 401
        ? t(fallback)
        : error.message;

  const switchMode = (next) => {
    setMode(next);
    setPassword("");
    setFieldErrors({});
    setFormError(null);
  };

  const validate = () => {
    const errors = {};
    if (isStudent) {
      if (!universityId.trim()) errors.universityId = t("required");
      if (!password) errors.password = t("required");
      return errors;
    }
    const trimmedEmail = email.trim();
    // A username or an email both work; for an email, the part before "@" is the username.
    if (!trimmedEmail) {
      errors.email = t("required");
    }

    if (!password) {
      errors.password = t("required");
    }

    return errors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const errors = validate();
    setFieldErrors(errors);
    setFormError(null);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    if (isStudent) {
      try {
        const user = await signInWithUniversityId(universityId.trim(), password);
        navigate(postLoginPath(searchParams, user.role), { replace: true });
      } catch (error) {
        setFormError(signInError(error, "unknownUniversityId"));
        setSubmitting(false);
      }
      return;
    }
    try {
      const trimmedEmail = email.trim();
      const username = trimmedEmail.includes("@")
        ? trimmedEmail.split("@")[0].toLowerCase()
        : trimmedEmail.toLowerCase();

      const user = await signIn({
        username,
        email: trimmedEmail,
        password,
      });

      try {
        if (rememberMe) {
          localStorage.setItem("acops_remember_email", trimmedEmail);
        } else {
          localStorage.removeItem("acops_remember_email");
        }
      } catch {
        // Ignore localStorage restrictions
      }

      navigate(postLoginPath(searchParams, user.role), { replace: true });
    } catch (error) {
      setFormError(signInError(error, "invalidCredentials"));
      setSubmitting(false);
    }
  };

  return (
    <>
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        {formError && (
          <Alert tone="danger" className="text-body-md py-2">
            {formError}
          </Alert>
        )}

        <div
          role="tablist"
          aria-label={t("signInAs")}
          className="grid grid-cols-2 gap-1 rounded-lg bg-surface-container-low p-1"
        >
          {["staff", "student"].map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={mode === key}
              onClick={() => switchMode(key)}
              className={`pressable flex h-8 items-center justify-center gap-1.5 rounded-md text-body-sm font-medium transition-colors cursor-pointer ${
                mode === key
                  ? "bg-surface-container-lowest text-on-surface"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              <Icon name={key === "staff" ? "badge" : "school"} size={15} />
              <span>{t(`mode.${key}`)}</span>
            </button>
          ))}
        </div>

        {isStudent ? (
          <div key="student" className="fade-swap flex flex-col gap-1">
            <label
              htmlFor="login-university-id"
              className="text-body-sm font-medium text-on-surface transition-colors"
            >
              {t("universityId")}
            </label>
            <div className="relative">
              <span
                className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-on-surface-variant"
                aria-hidden="true"
              >
                <Icon name="id_card" size={17} />
              </span>
              <input
                id="login-university-id"
                type="text"
                inputMode="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                placeholder={t("universityIdPlaceholder")}
                value={universityId}
                onChange={(e) => {
                  setUniversityId(e.target.value);
                  if (fieldErrors.universityId) setFieldErrors({});
                }}
                aria-invalid={fieldErrors.universityId ? true : undefined}
                aria-describedby={
                  fieldErrors.universityId ? "university-id-error" : "university-id-hint"
                }
                className={`h-10 w-full rounded-lg border bg-surface-container-lowest ps-10 pe-4 text-body-md text-on-surface placeholder:text-outline transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none ${
                  fieldErrors.universityId
                    ? "border-error focus:border-error focus:ring-error/20"
                    : "border-outline-variant hover:border-outline"
                }`}
              />
            </div>
            {fieldErrors.universityId ? (
              <p
                id="university-id-error"
                className="flex items-center gap-1 text-body-sm text-error"
              >
                <Icon name="error" size={13} />
                <span>{fieldErrors.universityId}</span>
              </p>
            ) : (
              <p id="university-id-hint" className="text-body-sm text-on-surface-variant">
                {t("universityIdHint")}
              </p>
            )}
          </div>
        ) : (
          <>
            {/* Institutional Email Field */}
            <div className="flex flex-col gap-1">
              <label
                htmlFor="login-email"
                className="text-body-sm font-medium text-on-surface transition-colors"
              >
                {t("usernameOrEmail")}
              </label>
              <div className="relative">
                <span
                  className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-on-surface-variant"
                  aria-hidden="true"
                >
                  <Icon name="mail" size={17} />
                </span>
                <input
                  id="login-email"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder={t("usernameOrEmailPlaceholder")}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldErrors.email) {
                      setFieldErrors((prev) => ({ ...prev, email: undefined }));
                    }
                  }}
                  aria-invalid={fieldErrors.email ? true : undefined}
                  aria-describedby={fieldErrors.email ? "email-error" : undefined}
                  className={`h-10 w-full rounded-lg border bg-surface-container-lowest ps-10 pe-4 text-body-md text-on-surface placeholder:text-outline transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none ${
                    fieldErrors.email
                      ? "border-error focus:border-error focus:ring-error/20"
                      : "border-outline-variant hover:border-outline"
                  }`}
                />
              </div>
              {fieldErrors.email && (
                <p id="email-error" className="flex items-center gap-1 text-body-sm text-error">
                  <Icon name="error" size={13} />
                  <span>{fieldErrors.email}</span>
                </p>
              )}
            </div>
          </>
        )}

        <>
          {/* Password Field */}
          <div className="flex flex-col gap-1">
            <label
              htmlFor="login-password"
              className="text-body-sm font-medium text-on-surface transition-colors"
            >
              {t("password")}
            </label>
            <div className="relative">
              <span
                className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-on-surface-variant"
                aria-hidden="true"
              >
                <Icon name="lock" size={17} />
              </span>
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder={t("passwordPlaceholder")}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({ ...prev, password: undefined }));
                  }
                }}
                aria-invalid={fieldErrors.password ? true : undefined}
                aria-describedby={fieldErrors.password ? "password-error" : undefined}
                className={`h-10 w-full rounded-lg border bg-surface-container-lowest ps-10 pe-10 text-body-md text-on-surface placeholder:text-outline transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none ${
                  fieldErrors.password
                    ? "border-error focus:border-error focus:ring-error/20"
                    : "border-outline-variant hover:border-outline"
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? t("hidePassword") : t("showPassword")}
                className="absolute end-1.5 top-1/2 grid size-7.5 -translate-y-1/2 place-items-center rounded-md text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface focus:outline-none cursor-pointer"
              >
                <Icon name={showPassword ? "visibility_off" : "visibility"} size={17} />
              </button>
            </div>
            {fieldErrors.password && (
              <p id="password-error" className="flex items-center gap-1 text-body-sm text-error">
                <Icon name="error" size={13} />
                <span>{fieldErrors.password}</span>
              </p>
            )}
          </div>

          {/* Remember me & password help */}
          {!isStudent && (
            <div className="flex items-center justify-between pt-0.5 text-body-sm">
              <label className="inline-flex cursor-pointer select-none items-center gap-1.5 text-on-surface-variant hover:text-on-surface transition-colors">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="size-3.5 sm:size-4 rounded border-outline-variant text-on-surface accent-primary cursor-pointer"
                />
                <span className="text-body-sm">{t("rememberMe")}</span>
              </label>
              {/* No password reset: an admin resets staff passwords (user:reset-password). */}
              <span className="text-body-sm text-on-surface-variant">
                {t("forgotPasswordAskAdmin")}
              </span>
            </div>
          )}
        </>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={submitting}
          className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-primary text-on-primary hover:bg-primary/90 px-4 text-body-md font-medium pressable disabled:pointer-events-none disabled:opacity-60 cursor-pointer"
        >
          {submitting ? (
            <span className="flex items-center gap-2">
              <span className="size-3.5 animate-spin rounded-full border-2 border-on-primary/30 border-t-on-primary" />
              <span>{t("submit")}...</span>
            </span>
          ) : (
            <>
              <span>{t("submit")}</span>
              <Icon name="arrow_forward" size={16} flipRtl />
            </>
          )}
        </button>

        <p className="text-center text-body-sm text-on-surface-variant">
          {t("advisorPrompt")}{" "}
          <Link to={PATHS.advisorSignUp} className="font-medium text-on-surface hover:underline">
            {t("advisorSignUpLink")}
          </Link>
        </p>

        {/* Contact Administrator / Account Assistance */}
        <p className="mt-2 text-center text-body-sm text-on-surface-variant">
          {t("noAccount")}{" "}
          <button
            type="button"
            onClick={() => setAdminDialogOpen(true)}
            className="font-medium text-on-surface hover:text-primary hover:underline focus:outline-none transition-colors cursor-pointer"
          >
            {t("contactAdmin")}
          </button>
        </p>
      </form>

      {/* Contact Administrator Dialog */}
      <Dialog
        open={adminDialogOpen}
        onClose={() => setAdminDialogOpen(false)}
        title={t("contactModal.title")}
        size="sm"
        footer={
          <div className="flex gap-2">
            <a
              href="mailto:it-support@nu.edu.eg?subject=ACOPS%20Account%20Request"
              className="inline-flex h-9 items-center justify-center rounded-md pressable bg-primary px-4 text-body-sm font-medium text-on-primary hover:bg-primary/90"
            >
              <Icon name="mail" size={16} className="me-1.5" />
              <span>it-support@nu.edu.eg</span>
            </a>
            <Button variant="secondary" size="sm" onClick={() => setAdminDialogOpen(false)}>
              {t("contactModal.close")}
            </Button>
          </div>
        }
      >
        <div className="space-y-3 text-body-md text-on-surface-variant">
          <p>{t("contactModal.desc")}</p>
          <div className="rounded-lg bg-surface-container-low p-3 text-body-sm space-y-1.5 border border-outline-variant">
            <div className="flex items-center gap-2 text-on-surface font-medium">
              <Icon name="domain" size={16} className="text-on-surface" />
              <span>{t("branding.nuCs")}</span>
            </div>
            <div className="flex items-center gap-2">
              <Icon name="location_on" size={16} className="text-on-surface-variant" />
              <span>{t("contactModal.office")}</span>
            </div>
            <div className="flex items-center gap-2">
              <Icon name="email" size={16} className="text-on-surface-variant" />
              <span>{t("contactModal.email")}</span>
            </div>
          </div>
        </div>
      </Dialog>
    </>
  );
}
