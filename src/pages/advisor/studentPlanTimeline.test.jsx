import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import "@/i18n";
import { StudentPlanTimeline } from "./StudentPlanTimeline";

const slot = (id, code, status) => ({
  id,
  slot_kind: "course",
  course_id: id,
  course_code: code,
  course_title: `${code} title`,
  credits: 3,
  progress: { status },
});
const plan = {
  terms: [
    {
      study_year: 1,
      term_type: "fall",
      slots: [
        slot(1, "CSCI 101", "passed"),
        slot(2, "MATH 111", "failed"),
        slot(3, "ENGL 101", "not_taken"),
      ],
    },
  ],
};
const course = (id, code, state, letter) => ({
  enrollment_id: id,
  course_id: id,
  code,
  title: `${code} title`,
  credits: 3,
  attempt_state: state,
  letter,
});
const transcript = [
  {
    academic_term_id: 1,
    academic_year: 2024,
    term_type: "fall",
    credits_attempted: 6,
    courses: [
      course(1, "CSCI 101", "passed", "A"),
      course(2, "MATH 111", "failed", "F"),
      course(9, "ARTS 201", "passed", "B"),
    ],
  },
];

describe("advisor plan timeline", () => {
  afterEach(cleanup);
  it("lists what was taken per semester, marks off-plan courses and lists the missing ones", () => {
    render(<StudentPlanTimeline plan={plan} transcript={transcript} />);
    expect(screen.getByText("Fall 2024")).toBeTruthy();
    expect(screen.getByText(/Passed · A/)).toBeTruthy();
    expect(screen.getByText("Not on plan")).toBeTruthy();
    expect(screen.getByText(/Not enrolled yet · 1/)).toBeTruthy();
    expect(screen.getByText(/Failed · F/)).toBeTruthy();
    expect(screen.getAllByText("ENGL 101").length).toBe(1);
  });
});
