#!/usr/bin/env node
/**
 * Builds the offline deployment bundle. Run this on the machine that HAS
 * internet (your Windows box); it is cross-platform and needs only Node and
 * Docker on PATH.
 *
 *     npm run offline:prepare
 *
 * It produces two things inside this folder:
 *
 *   docker/npm-cache/   an npm cache holding every package both builds need,
 *                       fetched for linux/musl/x64 rather than for this
 *                       machine's platform. The Dockerfiles install from it
 *                       with `npm ci --offline`, so the air-gapped server
 *                       never resolves a package over the network.
 *
 *   docker/images.tar   the pinned base images, saved with `docker save`.
 *                       On the server: `docker load -i docker/images.tar`.
 *
 * Why the platform override matters: npm only downloads the optional
 * dependencies matching the host platform. Run on Windows without it, the
 * cache would hold @img/sharp-win32-x64 and @rollup/rollup-win32-x64-msvc,
 * and the Alpine build would then try to fetch the musl builds it actually
 * needs — from a machine with no internet. The --os/--libc/--cpu flags force
 * npm to resolve the linux/musl set instead.
 *
 * Flags:
 *   --skip-images   only refresh the npm cache
 *   --skip-npm      only refresh the image bundle
 */
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CACHE_DIR = path.join(ROOT, "docker", "npm-cache");
const IMAGES_TAR = path.join(ROOT, "docker", "images.tar");

const TARGET = { os: "linux", libc: "musl", cpu: "x64" };

/**
 * Native packages the Alpine builds need. npm's platform flags should pull
 * these in on their own; they are asserted explicitly afterwards so a change
 * in npm's optional-dependency handling surfaces here — where there is still
 * internet to fix it — rather than as a failed build on the air-gapped server.
 */
const REQUIRED_MUSL_PACKAGES = [
  "@img/sharp-linuxmusl-x64",
  "@img/sharp-libvips-linuxmusl-x64",
  "@rollup/rollup-linux-x64-musl",
  "@tailwindcss/oxide-linux-x64-musl",
  "lightningcss-linux-x64-musl",
];

const args = new Set(process.argv.slice(2));
const skipImages = args.has("--skip-images");
const skipNpm = args.has("--skip-npm");

// ── helpers ──────────────────────────────────────────────────────────────────

function fail(message) {
  console.error(`\n[offline] ERROR: ${message}\n`);
  process.exit(1);
}

function step(message) {
  console.log(`\n[offline] ${message}`);
}

function run(cmd, cmdArgs, opts = {}) {
  const { capture = false, allowFailure = false, cwd = ROOT } = opts;
  const res = spawnSync(cmd, cmdArgs, {
    cwd,
    stdio: capture ? "pipe" : "inherit",
    // npm is npm.cmd on Windows; a shell makes one command line work on both.
    shell: process.platform === "win32",
    encoding: "utf8",
  });
  if (res.status !== 0 && !allowFailure) {
    fail(`\`${cmd} ${cmdArgs.join(" ")}\` exited with code ${res.status}`);
  }
  return res;
}

/**
 * Image tags come from .env (falling back to .env.example) so the saved bundle
 * always matches what docker-compose.yml will ask for at build time.
 */
function readImagePins() {
  const pins = {
    NODE_IMAGE: "node:22-alpine",
    NGINX_IMAGE: "nginx:1.27-alpine",
    POSTGRES_IMAGE: "postgres:16-alpine",
  };
  const envFile = [path.join(ROOT, ".env"), path.join(ROOT, ".env.example")].find((f) =>
    existsSync(f),
  );
  if (envFile) {
    const text = readFileSync(envFile, "utf8");
    for (const key of Object.keys(pins)) {
      const match = text.match(new RegExp(`^\\s*${key}\\s*=\\s*(\\S+)\\s*$`, "m"));
      if (match) pins[key] = match[1];
    }
  }
  return Object.values(pins);
}

/** Recursive file count + size, so the summary can report the cache footprint. */
function measure(dir) {
  let files = 0;
  let bytes = 0;
  const walk = (d) => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else {
        files += 1;
        bytes += statSync(full).size;
      }
    }
  };
  if (existsSync(dir)) walk(dir);
  return { files, mb: (bytes / 1024 / 1024).toFixed(1) };
}

// ── npm cache ────────────────────────────────────────────────────────────────

/**
 * Populates the shared cache with one workspace's dependency tree, resolved
 * for linux/musl/x64. The install runs in a throwaway directory — the cache is
 * the side effect we want, not the node_modules.
 */
function cacheWorkspace(label, workspaceDir) {
  step(`caching ${label} dependencies for ${TARGET.os}/${TARGET.libc}/${TARGET.cpu}`);

  const scratch = path.join(os.tmpdir(), `offline-cache-${label}-${Date.now()}`);
  mkdirSync(scratch, { recursive: true });

  for (const file of ["package.json", "package-lock.json"]) {
    const from = path.join(workspaceDir, file);
    if (!existsSync(from)) {
      fail(
        `${path.relative(ROOT, from)} is missing.\n` +
          `  Run \`npm install\` in ${path.relative(ROOT, workspaceDir) || "."} first — ` +
          `the lockfile is what pins the exact versions cached here.`,
      );
    }
    copyFileSync(from, path.join(scratch, file));
  }

  run(
    "npm",
    [
      "ci",
      "--cache",
      CACHE_DIR,
      `--os=${TARGET.os}`,
      `--libc=${TARGET.libc}`,
      `--cpu=${TARGET.cpu}`,
      // Fill the cache; don't try to run install hooks built for a platform
      // this machine cannot execute.
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
    ],
    { cwd: scratch },
  );

  rmSync(scratch, { recursive: true, force: true });
}

/** Fetches each musl binary by name and verifies it is present in the cache. */
function ensureMuslPackages() {
  step("verifying musl prebuilt binaries are cached");

  const missing = [];
  for (const pkg of REQUIRED_MUSL_PACKAGES) {
    // `npm cache add` fetches the tarball directly, bypassing the platform
    // filtering that would otherwise skip a foreign-platform optional dep.
    // It is idempotent, so running it unconditionally is both simpler and
    // more reliable than parsing `npm cache ls` output.
    const res = run("npm", ["cache", "add", pkg, "--cache", CACHE_DIR], {
      capture: true,
      allowFailure: true,
    });
    if (res.status === 0) {
      console.log(`  ✓ ${pkg}`);
    } else {
      missing.push(pkg);
      console.log(`  ✗ ${pkg}`);
    }
  }

  if (missing.length > 0) {
    fail(
      `could not cache: ${missing.join(", ")}\n` +
        `  The offline Docker build WILL fail on the server without these.\n` +
        `  Check npm registry access and re-run.`,
    );
  }
}

// ── image bundle ─────────────────────────────────────────────────────────────

function bundleImages(images) {
  step(`pulling and saving base images: ${images.join(", ")}`);

  if (run("docker", ["--version"], { capture: true, allowFailure: true }).status !== 0) {
    fail("docker is not on PATH. Install Docker Desktop, or re-run with --skip-images.");
  }

  for (const image of images) run("docker", ["pull", image]);
  run("docker", ["save", "-o", IMAGES_TAR, ...images]);
}

// ── main ─────────────────────────────────────────────────────────────────────

console.log("[offline] preparing air-gapped deployment bundle");
console.log(`[offline] project root: ${ROOT}`);

if (!skipNpm) {
  mkdirSync(CACHE_DIR, { recursive: true });
  cacheWorkspace("frontend", ROOT);
  cacheWorkspace("backend", path.join(ROOT, "server"));
  ensureMuslPackages();

  const size = measure(CACHE_DIR);
  console.log(`\n[offline] npm cache ready: ${size.files} files, ${size.mb} MB`);
}

if (!skipImages) {
  bundleImages(readImagePins());
  const mb = existsSync(IMAGES_TAR) ? (statSync(IMAGES_TAR).size / 1024 / 1024).toFixed(1) : "0";
  console.log(`\n[offline] image bundle ready: docker/images.tar (${mb} MB)`);
}

console.log(`
[offline] Done. To deploy:

  1. Zip this entire folder (including docker/npm-cache and docker/images.tar)
  2. Copy the zip to the server and unpack it
  3. On the server, once:
         docker load -i docker/images.tar
  4. cp .env.example .env  and edit it — SERVER_NAME, POSTGRES_PASSWORD,
     DATABASE_URL and JWT_SECRET have no working defaults
  5. docker compose up -d --build

  No step after (2) touches the network.
`);
