// The Student mode of the sign-in form: the university ID and the shared student password.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { Outlet, RouterProvider, createMemoryRouter } from "react-router";
import { ThemeProvider } from "@/features/preferences/ThemeProvider";
import { PATHS } from "@/routes/paths";
import { ApiError } from "@/services/ApiError";
import { authApi } from "@/services/api/auth";
import { queryClient } from "@/services/queryClient";
import { AuthProvider } from "./AuthProvider";
import { LoginForm } from "./LoginForm";

vi.mock("@/services/api/auth", () => ({
  authApi: { me: vi.fn(), login: vi.fn(), logout: vi.fn(), studentLogin: vi.fn() },
}));

function renderLogin() {
  const router = createMemoryRouter(
    [
      {
        element: (
          <AuthProvider>
            <Outlet />
          </AuthProvider>
        ),
        children: [
          { path: PATHS.login, element: <LoginForm /> },
          { path: PATHS.student.dashboard, element: <h1>Student home</h1> },
        ],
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
  return router;
}

beforeEach(() => {
  authApi.me.mockRejectedValue(new ApiError({ status: 401, code: "UNAUTHENTICATED" }));
});

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.clearAllMocks();
});

describe("student sign-in", () => {
  it("signs a student in with the university ID and the shared password", async () => {
    authApi.studentLogin.mockResolvedValue({
      user: { id: 9, role: "student", username: "202312345", student_id: 3 },
    });
    renderLogin();
    fireEvent.click(await screen.findByRole("tab", { name: "Student" }));
    fireEvent.change(screen.getByLabelText("University ID"), { target: { value: " 202312345 " } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "shared-pass" } });
    fireEvent.click(screen.getByRole("button", { name: /Sign in/ }));
    await screen.findByRole("heading", { name: "Student home" });
    expect(authApi.studentLogin).toHaveBeenCalledWith({ universityId: "202312345", password: "shared-pass" });
    expect(authApi.login).not.toHaveBeenCalled();
  });

  it("says when the ID or password is wrong and asks for both when empty", async () => {
    authApi.studentLogin.mockRejectedValue(
      new ApiError({ status: 401, code: "INVALID_CREDENTIALS" }),
    );
    renderLogin();
    fireEvent.click(await screen.findByRole("tab", { name: "Student" }));
    fireEvent.click(screen.getByRole("button", { name: /Sign in/ }));
    expect((await screen.findAllByText("This field is required.")).length).toBe(2);
    expect(authApi.studentLogin).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("University ID"), { target: { value: "000" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "wrong" } });
    fireEvent.click(screen.getByRole("button", { name: /Sign in/ }));
    await waitFor(() =>
      expect(
        screen.getByText("The university ID or password is wrong. Check both and try again."),
      ).toBeTruthy(),
    );
  });

  it("localizes access restriction for non-active students", async () => {
    authApi.studentLogin.mockRejectedValue(
      new ApiError({ status: 403, code: "STUDENT_STATUS_RESTRICTED" }),
    );
    renderLogin();
    fireEvent.click(await screen.findByRole("tab", { name: "Student" }));
    fireEvent.change(screen.getByLabelText("University ID"), {
      target: { value: "202312345" },
    });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "shared-pass" } });
    fireEvent.click(screen.getByRole("button", { name: /Sign in/ }));
    expect(
      await screen.findByText(
        "This student account can't sign in right now. Please ask an admin for help.",
      ),
    ).toBeTruthy();
  });
});
