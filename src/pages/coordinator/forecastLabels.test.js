import { describe, expect, it } from "vitest";
import { parseMethodLabel } from "./forecastLabels";

describe("parseMethodLabel", () => {
  it("reads the code and both switches of a prediction run", () => {
    const label =
      "prediction v5; seed 20261220, 1000 draws; without students missing a prerequisite; code dd2dd73";
    expect(parseMethodLabel(label)).toEqual({
      method: "prediction v5; seed 20261220, 1000 draws",
      code: "dd2dd73",
      isPrediction: true,
      outsideIncluded: false,
      aboveCapIncluded: true,
    });
  });

  it("treats an older label as a rules run with everything included and no code", () => {
    const parsed = parseMethodLabel("phase1-baseline v1");
    expect(parsed).toMatchObject({ method: "phase1-baseline v1", code: null, isPrediction: false });
    expect(parsed.outsideIncluded && parsed.aboveCapIncluded).toBe(true);
  });

  it("copes with a missing label", () => {
    expect(parseMethodLabel(null)).toMatchObject({ method: null, code: null });
  });
});
