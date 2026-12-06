import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";
import LandingPage from "./LandingPage";

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: null }),
}));

vi.mock("@/layouts/shell/PreferenceControls", () => ({
  PreferenceControls: () => <div aria-label="Theme and language controls" />,
}));

function renderLandingPage() {
  return render(
    <MemoryRouter>
      <LandingPage />
    </MemoryRouter>,
  );
}

describe("LandingPage", () => {
  beforeEach(() => i18n.changeLanguage("en"));
  it("shows implemented academic tools without fabricated course-load data", () => {
    renderLandingPage();

    expect(
      screen.getByRole("heading", {
        name: "Course offerings and student progress, all in one place.",
      }),
    ).not.toBeNull();
    expect(screen.getByText("Course catalog")).not.toBeNull();
    expect(screen.queryByText(/Fall 2026|CS 101|Term Draft v3/)).toBeNull();
  });

  it("fits one screen and swaps the panel with the tabs", async () => {
    renderLandingPage();

    const tabs = screen.getByRole("tablist", { name: "Main navigation" });
    expect(tabs.textContent).toContain("Planning");
    expect(document.querySelector(".overflow-y-auto")).not.toBeNull();

    fireEvent.click(screen.getByRole("tab", { name: "Progress" }));
    expect(screen.getByRole("tab", { name: "Progress" }).getAttribute("aria-selected")).toBe(
      "true",
    );
    expect(await screen.findByText("Cumulative GPA")).not.toBeNull();

    fireEvent.click(screen.getByRole("tab", { name: "Get started" }));
    expect(await screen.findByText("Academic administration")).not.toBeNull();
  });

  it("keeps account routes available", () => {
    renderLandingPage();

    expect(
      screen
        .getAllByRole("link", { name: "Sign in" })
        .some((link) => link.getAttribute("href") === "/login"),
    ).toBe(true);
    expect(
      screen
        .getAllByRole("link", { name: "Student sign in" })
        .some((link) => link.getAttribute("href") === "/login?as=student"),
    ).toBe(true);
  });
});
