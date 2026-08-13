import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [
    // `tanstackStart()` already registers the TanStack Router plugin, with
    // route code-splitting on by default. Registering `TanStackRouterVite()`
    // alongside it runs the code splitter twice — that survives a production
    // build but breaks `vite dev` with `Duplicate declaration "hot"`.
    tanstackStart({
      // SPA mode: emit a static `dist/client` that nginx can serve directly.
      // The Docker `frontend` service is a plain nginx container with no Node
      // runtime, so the build must not depend on an SSR process at runtime.
      spa: { enabled: true },

      // Per-route prerendering is off on purpose. The frontend image is built
      // with no database or API reachable (that is the whole point of the
      // offline deployment), so prerendered pages could only ever contain the
      // empty "Loading…" chrome — no SEO gain — while their static markup
      // disagreed with what the client renders once data arrives, producing
      // React hydration errors on any URL carrying search params.
      // The build still emits the SPA shell, which scripts/postbuild.mjs
      // copies to index.html for nginx to serve on every route.
      prerender: { enabled: false },
    }),
    react(),
    tailwindcss(),
    tsconfigPaths(),
  ],
});
