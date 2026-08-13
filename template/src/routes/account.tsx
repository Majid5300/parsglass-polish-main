import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { Container } from "@/components/layout/Container";
import { StorefrontLayout } from "@/components/layout/StorefrontLayout";
import { AccountNav } from "@/components/account/AccountNav";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/account")({
  component: AccountLayout,
});

/**
 * Guarded layout for the customer panel.
 *
 * The check runs client-side: the app is a prerendered SPA with no server
 * session, so there is nothing to gate on during the build. Every account
 * endpoint is independently authenticated on the API, so this is a navigation
 * convenience, not the security boundary.
 */
function AccountLayout() {
  const navigate = useNavigate();
  const { isAuthenticated, isLoading } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      navigate({ to: "/auth", search: { redirect: pathname }, replace: true });
    }
  }, [isAuthenticated, isLoading, navigate, pathname]);

  if (isLoading) {
    return (
      <StorefrontLayout>
        <Container className="py-20">
          <div className="mx-auto h-8 w-40 animate-pulse rounded bg-muted" />
        </Container>
      </StorefrontLayout>
    );
  }

  if (!isAuthenticated) {
    return (
      <StorefrontLayout>
        <Container className="py-20">
          <EmptyState
            icon={Lock}
            title="Sign in required"
            description="This area is only available to signed-in customers."
            action={
              <Button asChild>
                <Link to="/auth" search={{ redirect: pathname }}>
                  Sign in
                </Link>
              </Button>
            }
          />
        </Container>
      </StorefrontLayout>
    );
  }

  return (
    <StorefrontLayout>
      <Container className="py-8 sm:py-12">
        <h1 className="mb-8 text-2xl font-semibold tracking-tight sm:text-3xl">My account</h1>
        <div className="flex flex-col gap-8 lg:flex-row">
          <AccountNav />
          <div className="min-w-0 flex-1">
            <Outlet />
          </div>
        </div>
      </Container>
    </StorefrontLayout>
  );
}
