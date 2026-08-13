import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  HeadContent,
  Link,
  Outlet,
  Scripts,
  useRouter,
} from "@tanstack/react-router";
import { Toaster } from "sonner";
import { useEffect, useState, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { Button } from "@/components/ui/button";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Storefront — commerce template" },
      {
        name: "description",
        content: "A minimal, RTL-first e-commerce storefront template.",
      },
      { name: "theme-color", content: "#ffffff" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      // Self-hosted so nothing is fetched from a CDN — the deployment target
      // has no internet access.
      {
        rel: "preload",
        href: "/fonts/Vazirmatn[wght].woff2",
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFound,
  errorComponent: ErrorScreen,
});

/**
 * `dir="rtl"` here is the single switch for the whole app: every component
 * uses logical properties (ps/pe/ms/me/start/end), so flipping this attribute
 * is all an LTR build needs.
 */
function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      {/* Nested routes render here — removing <Outlet /> breaks every child route. */}
      <Outlet />
      <ClientToaster />
    </QueryClientProvider>
  );
}

/**
 * The toaster mounts only after hydration.
 *
 * nginx serves one static shell for every route, and that shell is a snapshot
 * of the app at build time. Anything rendered above the router's suspense
 * boundary ends up baked into it and has to hydrate byte-identically on every
 * route — which sonner cannot promise, since its markup depends on
 * `document.dir` and on viewport measurements that do not exist at build time.
 * Mounting it client-side keeps the shell body empty, so there is nothing at
 * the root for React to disagree with.
 */
function ClientToaster() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return <Toaster position="top-center" dir="rtl" richColors closeButton />;
}

function NotFound() {
  return (
    <CenteredMessage
      title="404"
      heading="Page not found"
      body="The page you were looking for doesn't exist or has moved."
    >
      <Button asChild>
        <Link to="/">Back to home</Link>
      </Button>
    </CenteredMessage>
  );
}

function ErrorScreen({ error, reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  return (
    <CenteredMessage
      title="!"
      heading="Something went wrong"
      body={error.message || "An unexpected error occurred."}
    >
      <Button
        onClick={() => {
          router.invalidate();
          reset();
        }}
      >
        Try again
      </Button>
      <Button variant="outline" asChild>
        <Link to="/">Go home</Link>
      </Button>
    </CenteredMessage>
  );
}

function CenteredMessage({
  title,
  heading,
  body,
  children,
}: {
  title: string;
  heading: string;
  body: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="max-w-md text-center">
        <div className="num text-5xl font-semibold text-muted-foreground/40">{title}</div>
        <h1 className="mt-4 text-xl font-semibold tracking-tight">{heading}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{body}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">{children}</div>
      </div>
    </div>
  );
}
