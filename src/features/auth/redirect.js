import { ROLE_HOME } from "@/config/roles";

/**
 * Where to go after signing in: the ?redirect= path when it is a same-app path
 * (never an absolute or protocol-relative URL — open-redirect guard), else the role home.
 */
export function postLoginPath(searchParams, role) {
  const redirect = searchParams.get("redirect");
  const safe = redirect?.startsWith("/") && !redirect.startsWith("//") ? redirect : null;
  return safe && !belongsToOtherRole(safe, role) ? safe : ROLE_HOME[role];
}

/** A page of another role's section (the last coordinator page for a new advisor) is never a target. */
function belongsToOtherRole(path, role) {
  const pathname = path.split(/[?#]/)[0];
  return Object.entries(ROLE_HOME).some(
    ([otherRole, home]) =>
      otherRole !== role && (pathname === home || pathname.startsWith(`${home}/`)),
  );
}
