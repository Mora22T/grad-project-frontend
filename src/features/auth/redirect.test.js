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
});
