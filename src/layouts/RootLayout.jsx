import { Suspense } from "react";
import { Outlet, ScrollRestoration } from "react-router";
import { PageLoader } from "@/components/common/PageLoader";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { AIChatProvider } from "@/features/chat/AIChatProvider";

/**
 * Top of the route tree: the session (AuthProvider needs the router for redirects),
 * scroll restoration, and the lazy-page loading fallback.
 */
export function RootLayout() {
  return (
    <AuthProvider>
      <AIChatProvider>
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
        {/* Keyed by path only: a page, filter or sort change only edits the query string and
            must keep the scroll position. A different page still starts at the top. */}
        <ScrollRestoration getKey={(location) => location.pathname} />
      </AIChatProvider>
    </AuthProvider>
  );
}
