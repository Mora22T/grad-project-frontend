import { http } from "@/services/http";

/** Auth endpoints from docs/api-contract.md. The session itself is an httpOnly cookie. */
export const authApi = {
  login: ({ username, password }) => http.post("/auth/login", { username, password }),
  /** Students sign in with the university ID and the one password shared by all students (doctor, 2026-12-07). */
  studentLogin: ({ universityId, password }) =>
    http.post("/auth/student-login", { university_id: universityId, password }),
  advisorSignUp: ({ username, password, fullName }) =>
    http.post("/auth/signup/advisor", { username, password, full_name: fullName }),
  logout: () => http.post("/auth/logout"),
  me: () => http.get("/me"),
  saveOnboarding: (preferences) => http.patch("/me/onboarding", preferences),
  changePassword: ({ current_password, new_password }) =>
    http.patch("/me/password", { current_password, new_password }),
};
