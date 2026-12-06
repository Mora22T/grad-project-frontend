import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";
import { useAuth } from "@/hooks/useAuth";
import HelpPage from "./HelpPage";

vi.mock("@/hooks/useAuth", () => ({ useAuth: vi.fn() }));

describe("HelpPage", () => {
  beforeEach(() => {
    useAuth.mockReturnValue({ user: { role: "student" } });
  });

  afterEach(async () => {
    await i18n.changeLanguage("en");
  });

  it("shows localized FAQ content and filters it by search", () => {
    render(<HelpPage />);

    expect(screen.getByRole("heading", { name: "Help center" })).toBeTruthy();
    expect(screen.getByText("What is the primary purpose of ACOPS?")).toBeTruthy();

    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "coming term" },
    });

    expect(screen.getByText("What is the primary purpose of ACOPS?")).toBeTruthy();
    expect(screen.queryByText("Where does a course's expected headcount come from?")).toBeNull();
  });

  it("uses the Arabic locale and preserves RTL document direction", async () => {
    await i18n.changeLanguage("ar");
    render(<HelpPage />);

    expect(screen.getByRole("heading", { name: "مركز المساعدة" })).toBeTruthy();
    expect(document.documentElement.dir).toBe("rtl");
  });
});
