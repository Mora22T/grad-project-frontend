import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { hasSavedChoice, LANGUAGE_KEY, THEME_KEY } from "@/features/preferences/storage";
import { useTheme } from "@/hooks/useTheme";
import { PATHS } from "@/routes/paths";
import { authApi } from "@/services/api/auth";
import { setUnauthorizedHandler } from "@/services/queryClient";
import { AuthContext } from "./AuthContext";
import { clearSignedOut, markSignedOut, SESSION_QUERY_KEY, toSessionUser } from "./session";

// Removes everything the browser holds about the signed-in user: every cached API
// response, the session entry, the remembered username, session storage and the mock
// session. Language and theme stay: they are settings of this device, not of the user.
function clearStoredUserData() {
  try {
    localStorage.removeItem("acops_remember_email");
    sessionStorage.clear();
  } catch {
    // Storage can be blocked (private mode); there is nothing stored to clear then.
  }
}

function clearUserData(queryClient) {
  // The session entry is set to null, never removed: AuthProvider watches that entry, and
  // removing it (queryClient.clear()) would leave the screen on the old user.
  queryClient.cancelQueries({ queryKey: SESSION_QUERY_KEY });
  queryClient.setQueryData(SESSION_QUERY_KEY, null);
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== SESSION_QUERY_KEY[0] });
  clearStoredUserData();
}

/**
 * Session state for the whole app. The real session is the httpOnly cookie set by
 * POST /auth/login; GET /me tells us who it belongs to (the role comes from the database).
 *
 * status: "loading" while /me is in flight, then "authenticated" or "anonymous".
 */
export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  // The address as of the last route change. A layout effect updates it before any page's
  // effects run, so a session check started by the new page already sees the new address.
  const locationRef = useRef(location);
  useLayoutEffect(() => {
    locationRef.current = location;
  });
  const { i18n } = useTranslation();
  const { setTheme } = useTheme();

  // The session ended while the user was inside the app (expired cookie, signed out in
  // another tab, password changed elsewhere): show the 401 page, whose Sign in button
  // brings them back to where they were. Signed-out visitors never get here.
  // The 401 page clears the user itself once it is on screen (clearSession below). Cleared
  // earlier, the signed-in page still on screen during the route change would send the
  // user to the login page instead.
  const signingOut = useRef(false);
  const endSession = () => {
    if (signingOut.current) return; // our own sign-out revokes the session: not an expiry
    if (!queryClient.getQueryData(SESSION_QUERY_KEY)) return;
    const { pathname, search } = locationRef.current;
    if (pathname === PATHS.sessionExpired) return; // several 401s at once
    const here = `${pathname}${search}`;
    navigate(`${PATHS.sessionExpired}?redirect=${encodeURIComponent(here)}`, { replace: true });
  };

  const session = useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: async () => {
      try {
        const { user } = await authApi.me();
        return toSessionUser(user);
      } catch (error) {
        if (error.isUnauthorized) {
          const previous = queryClient.getQueryData(SESSION_QUERY_KEY);
          // Someone was signed in a moment ago: keep them until the 401 page clears them.
          if (previous) {
            endSession();
            return previous;
          }
          return null; // signed out is a normal state, not an error
        }
        throw error;
      }
    },
    staleTime: Infinity,
    retry: false,
  });

  const user = session.data ?? null;
  const status = session.isPending ? "loading" : user ? "authenticated" : "anonymous";

  // The language and theme chosen in this browser (on the login page or anywhere else)
  // stay as they are after sign-in. The account's saved choice only fills in a setting
  // this browser has never chosen, for example on a new device.
  const applyPreferences = useCallback(
    (next) => {
      if (next.preferredLanguage && !hasSavedChoice(LANGUAGE_KEY)) {
        i18n.changeLanguage(next.preferredLanguage);
      }
      if (next.preferredTheme && !hasSavedChoice(THEME_KEY)) setTheme(next.preferredTheme);
    },
    [i18n, setTheme],
  );

  // Every way in (password, university ID, advisor signup) ends the same way.
  const startSession = useCallback(
    async (call) => {
      const { user: apiUser } = await call();
      const next = toSessionUser(apiUser);
      queryClient.setQueryData(SESSION_QUERY_KEY, next);
      clearSignedOut();
      applyPreferences(next);
      return next;
    },
    [queryClient, applyPreferences],
  );
  const signIn = useCallback(
    (credentials) => startSession(() => authApi.login(credentials)),
    [startSession],
  );
  const signInWithUniversityId = useCallback(
    (universityId, password) =>
      startSession(() => authApi.studentLogin({ universityId, password })),
    [startSession],
  );
  const signUpAdvisor = useCallback(
    (fields) => startSession(() => authApi.advisorSignUp(fields)),
    [startSession],
  );

  // Logs out: the server revokes the session and deletes the cookie, then the user lands on
  // the landing page and everything this browser kept about them is removed.
  // The local cleanup runs even if the server cannot be reached.
  const signOut = useCallback(async () => {
    signingOut.current = true;
    try {
      await authApi.logout();
    } catch {
      // Still clear everything below: a failed request must not leave the user signed in here.
    }
    // No page reload and no cache wipe while the signed-in page is on screen: both showed
    // a loading skeleton for a moment. The landing code is fetched first, so the route
    // changes at once; the cached user data is dropped after the signed-in page is gone.
    await import("@/pages/public/LandingPage").catch(() => {});
    clearStoredUserData();
    markSignedOut();
    queryClient.cancelQueries();
    await navigate(PATHS.landing, { replace: true });
    clearUserData(queryClient);
    // clearUserData empties session storage, flag included. The signed-in page can still be
    // mounted for a moment: without the flag its guard would send the user to /login with the
    // old page in ?redirect=, and the next person to sign in (another role) would be sent there.
    markSignedOut();
    signingOut.current = false;
  }, [navigate, queryClient]);

  // Any other request that comes back 401 mid-session means the same thing.
  useEffect(() => {
    setUnauthorizedHandler(endSession);
    return () => setUnauthorizedHandler(null);
  });

  const value = useMemo(
    () => ({
      user,
      status,
      signIn,
      signInWithUniversityId,
      signUpAdvisor,
      signOut,
      refresh: () => queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY }),
      clearSession: () => clearUserData(queryClient),
    }),
    [user, status, signIn, signInWithUniversityId, signUpAdvisor, signOut, queryClient],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
