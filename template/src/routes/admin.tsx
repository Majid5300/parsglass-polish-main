import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { AdminShell } from "@/components/admin/AdminShell";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/admin")({
  component: AdminLayout,
});

/**
 * Admin shell with a role gate.
 *
 * Client-side only, like the account gate — every `/api/admin/*` route
 * independently requires an admin JWT, so hiding the UI is convenience rather
 * than the security boundary.
 */
function AdminLayout() {
  const { isAdmin, isAuthenticated, isLoading } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-40 animate-pulse rounded bg-muted" />
      </div>
    );
  }

  if (!isAuthenticated || !isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <EmptyState
          icon={ShieldAlert}
          title="Admin access required"
          description={
            isAuthenticated
              ? "This account doesn't have admin privileges."
              : "Sign in with an admin account to open this panel."
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {!isAuthenticated && (
                <Button asChild>
                  <Link to="/auth" search={{ redirect: pathname }}>
                    Sign in
                  </Link>
                </Button>
              )}
              <Button variant="outline" asChild>
                <Link to="/">Back to store</Link>
              </Button>
            </div>
          }
          className="max-w-md"
        />
      </div>
    );
  }

  return (
    <AdminShell>
      <Outlet />
    </AdminShell>
  );
}
