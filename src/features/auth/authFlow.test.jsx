// Sign-in, sign-out and ended-session behaviour, with the real AuthProvider, guards and
// 401 page on a memory router. Only the auth API is faked.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Link, Outlet, RouterProvider, createMemoryRouter } from "react-router";
import { ThemeProvider } from "@/features/preferences/ThemeProvider";
import i18n from "@/i18n";
import { useAuth } from "@/hooks/useAuth";
import SessionExpiredPage from "@/pages/errors/SessionExpiredPage";
import { RequireAuth } from "@/routes/guards";
import { PATHS } from "@/routes/paths";
import { ApiError } from "@/services/ApiError";
import { authApi } from "@/services/api/auth";
import { queryClient } from "@/services/queryClient";
import { AuthProvider } from "./AuthProvider";
import { SESSION_QUERY_KEY, wasSignedOut } from "./session";

vi.mock("@/services/api/auth", () => ({
  authApi: { me: vi.fn(), login: vi.fn(), logout: vi.fn() },
}));

const ADMIN = { id: 1, role: "admin", username: "zz_admin", full_name: "Test Admin" };
const unauthorized = () =>
  new ApiError({ status: 401, code: "UNAUTHENTICATED", message: "Sign in to continue." });

// Stands in for a signed-in page that loads data from the API.
const loadPageData = vi.fn();
function AdminPage({ name }) {
  const { signOut } = useAuth();
  useQuery({ queryKey: ["page", name], queryFn: loadPageData });
  return (
    <div>
      <h1>{name}</h1>
      <Link to="/admin/courses">Open courses</Link>
      <button onClick={signOut}>Sign out</button>
    </div>
  );
}

function renderApp(path, initialEntries = [path]) {
  const router = createMemoryRouter(
    [
      {
        element: (
          <AuthProvider>
            <Outlet />
          </AuthProvider>
        ),
        children: [
          { path: PATHS.landing, element: <p>Landing page</p> },
          { path: PATHS.login, element: <p>Login page</p> },
          { path: PATHS.sessionExpired, element: <SessionExpiredPage /> },
          {
            element: <RequireAuth />,
            children: [
              { path: "/admin/users", element: <AdminPage name="Users" /> },
              { path: "/admin/courses", element: <AdminPage name="Courses" /> },
            ],
          },
        ],
      },
    ],
    { initialEntries, initialIndex: initialEntries.length - 1 },
  );
  render(
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ThemeProvider>,
  );
  return router;
}

const where = (router) => router.state.location.pathname + router.state.location.search;

beforeEach(() => {
  authApi.me.mockResolvedValue({ user: ADMIN });
  authApi.logout.mockResolvedValue(null);
  loadPageData.mockResolvedValue({ ok: true });
});

afterEach(() => {
  // Unmount before clearing the shared client: a still-mounted app refetches /me when its
  // cache is cleared, and that answer would land in the next test (signed out at random).
  cleanup();
  queryClient.clear();
  sessionStorage.clear();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("signed out", () => {
  it("sends a visitor who was never signed in to the login page, not the 401 page", async () => {
    authApi.me.mockRejectedValue(unauthorized());
    const router = renderApp("/admin/users");
    await screen.findByText("Login page");
    expect(where(router)).toBe("/login?redirect=%2Fadmin%2Fusers");
  });
});

describe("sign out", () => {
  it("ends the session on the server and moves to the landing page without a reload", async () => {
    const replace = vi.fn();
    vi.stubGlobal("location", { ...window.location, replace });
    const router = renderApp("/admin/users");
    fireEvent.click(await screen.findByRole("button", { name: "Sign out" }));

    await screen.findByText("Landing page", {}, { timeout: 4000 });
    expect(where(router)).toBe(PATHS.landing);
    expect(authApi.logout).toHaveBeenCalledOnce();
    expect(replace).not.toHaveBeenCalled();
    await waitFor(() => expect(queryClient.getQueryData(SESSION_QUERY_KEY)).toBeNull());
    // The flag survives the cleanup: while the old page is still mounted its guard must send
    // the user to the landing page, not to /login?redirect=<old page> (another role would follow it).
    expect(wasSignedOut()).toBe(true);
    expect(where(router)).toBe(PATHS.landing);
  });

  it("still signs out when the server cannot be reached", async () => {
    authApi.logout.mockRejectedValue(new ApiError({ status: 0, code: "NETWORK_ERROR" }));
    renderApp("/admin/users");
    fireEvent.click(await screen.findByRole("button", { name: "Sign out" }));

    await screen.findByText("Landing page", {}, { timeout: 4000 });
    await waitFor(() => expect(queryClient.getQueryData(SESSION_QUERY_KEY)).toBeNull());
  });
});

describe("session ended inside the app", () => {
  it("shows the 401 page when a page's data comes back 401", async () => {
    loadPageData.mockRejectedValue(unauthorized());
    const router = renderApp("/admin/users");

    await screen.findByRole("heading", { name: "Sign in to continue" });
    expect(where(router)).toBe("/session-expired?redirect=%2Fadmin%2Fusers");
    expect(screen.getByText("/admin/users")).toBeTruthy();
  });

  it("offers Sign in back to the page the user was on", async () => {
    loadPageData.mockRejectedValue(unauthorized());
    renderApp("/admin/users");
    const signIn = await screen.findByRole("link", { name: "Sign in" });
    expect(signIn.getAttribute("href")).toBe("/login?redirect=%2Fadmin%2Fusers");
  });

  it("forgets the user once the 401 page is showing", async () => {
    loadPageData.mockRejectedValue(unauthorized());
    renderApp("/admin/users");
    await screen.findByRole("heading", { name: "Sign in to continue" });

    await waitFor(() => expect(queryClient.getQueryData(SESSION_QUERY_KEY)).toBeNull());
    expect(screen.queryByText("Signed in as")).toBeNull();
  });

  it("finds a session ended elsewhere on the next page change", async () => {
    const router = renderApp("/admin/users");
    await screen.findByRole("heading", { name: "Users" });

    authApi.me.mockRejectedValue(unauthorized()); // signed out in another tab
    await act(async () => fireEvent.click(screen.getByRole("link", { name: "Open courses" })));

    await screen.findByRole("heading", { name: "Sign in to continue" });
    expect(where(router)).toBe("/session-expired?redirect=%2Fadmin%2Fcourses");
  });
});

describe("language and theme across sign-in", () => {
  function SignInButton() {
    const { signIn } = useAuth();
    return (
      <button onClick={() => signIn({ username: "zz_admin", password: "x" })}>Sign in now</button>
    );
  }

  function renderLogin() {
    const router = createMemoryRouter(
      [
        {
          element: (
            <AuthProvider>
              <Outlet />
            </AuthProvider>
          ),
          children: [{ path: PATHS.login, element: <SignInButton /> }],
        },
      ],
      { initialEntries: [PATHS.login] },
    );
    render(
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </ThemeProvider>,
    );
  }

  const SAVED_AS_LIGHT_ARABIC = { ...ADMIN, preferred_language: "ar", preferred_theme: "light" };

  beforeEach(() => {
    authApi.me.mockRejectedValue(unauthorized());
    authApi.login.mockResolvedValue({ user: SAVED_AS_LIGHT_ARABIC });
  });

  afterEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage("en");
    localStorage.clear();
    document.documentElement.classList.remove("dark");
  });

  it("keeps the language and theme chosen on the login page", async () => {
    localStorage.setItem("theme", "dark");
    await i18n.changeLanguage("en"); // saves "language" like the EN/ع button does
    renderLogin();

    fireEvent.click(await screen.findByRole("button", { name: "Sign in now" }));
    await waitFor(() => expect(authApi.login).toHaveBeenCalled());

    expect(i18n.language).toBe("en");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("uses the account's saved choice on a browser that has none", async () => {
    localStorage.clear();
    renderLogin();

    fireEvent.click(await screen.findByRole("button", { name: "Sign in now" }));
    await waitFor(() => expect(i18n.language).toBe("ar"));
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(localStorage.getItem("theme")).toBe("light");
  });
});
