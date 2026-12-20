import { describe, expect, it } from "vitest";
import { postLoginPath } from "./redirect";

const params = (redirect) => new URLSearchParams({ redirect });

describe("postLoginPath", () => {
  it("keeps a page of the user's own section", () => {
    expect(postLoginPath(params("/advisor/students"), "advisor")).toBe("/advisor/students");
  });
  it("keeps shared pages", () => {
    expect(postLoginPath(params("/notifications"), "advisor")).toBe("/notifications");
  });
  it("ignores another role's page and goes home", () => {
    expect(postLoginPath(params("/coordinator/forecast-runs?x=1"), "advisor")).toBe("/advisor");
  });
  it("never sends a role into another role's section, for every pair of roles", () => {
    const home = { admin: "/admin", coordinator: "/coordinator", advisor: "/advisor", student: "/student" };
    for (const from of Object.keys(home)) {
      for (const to of Object.keys(home)) {
        const target = postLoginPath(params(`${home[from]}/anything?x=1`), to);
        expect(target).toBe(from === to ? `${home[from]}/anything?x=1` : home[to]);
      }
    }
  });
  it("refuses an address that leaves the app", () => {
    expect(postLoginPath(params("//evil.example/x"), "student")).toBe("/student");
    expect(postLoginPath(params("https://evil.example"), "student")).toBe("/student");
  });
});
