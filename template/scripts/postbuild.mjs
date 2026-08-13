/**
 * Post-build: materialise `dist/client/index.html`.
 *
 * TanStack Start's SPA mode emits the app shell as `_shell.html` and never
 * writes an `index.html`. Every static host — nginx included — expects
 * `index.html` as the directory index, so without this step
 * `try_files $uri $uri/ /index.html` 404s on the home page.
 *
 * Copying rather than symlinking keeps it working inside a Docker COPY layer.
 */
import { copyFile, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const clientDir = path.join(root, "dist", "client");
const shell = path.join(clientDir, "_shell.html");
const index = path.join(clientDir, "index.html");

try {
  await access(shell);
} catch {
  console.error(
    `[postbuild] ${shell} not found. Did "vite build" run, and is SPA mode still enabled in vite.config.ts?`,
  );
  process.exit(1);
}

await copyFile(shell, index);
console.log("[postbuild] wrote dist/client/index.html from _shell.html");
