#!/usr/bin/env bash
# Verifies that a bundled browser/+driver/ directory tree (as shipped next
# to gmaps-fa.exe for the Windows build) contains real, working binaries
# rather than placeholder/stub files.
#
# This exists because of a real shipped bug: chrome-headless-shell.exe was
# swapped for a 0-byte placeholder to shrink the delivered zip, on the
# (wrong) assumption that Playwright never actually launches it. In fact
# Playwright's headless chromium.launch() with no explicit channel resolves
# to exactly "chromium-headless-shell" (see playwright-core's
# BrowserType.getExecutableName: `return options.headless ?
# "chromium-headless-shell" : "chromium"`), so a placeholder there breaks
# every real scrape with a Windows "spawn EFTYPE" error the moment a job
# runs -- something a plain "does the exe start" smoke test never exercises.
#
# Note: chrome.exe/chrome-headless-shell.exe are themselves tiny (a few MB)
# real launcher stubs -- the actual engine lives in chrome.dll alongside
# them -- so this checks each *package directory's total size* rather than
# any single file's size, which is what actually distinguishes a genuine
# Chrome-for-Testing download from a hollowed-out placeholder.
#
# Usage: verify-playwright-bundle.sh <bundle-dir>
#   <bundle-dir> must contain "browser/" and "driver/" as produced for the
#   Windows target.
set -euo pipefail

BUNDLE_DIR="${1:?usage: verify-playwright-bundle.sh <bundle-dir>}"

# path (relative to BUNDLE_DIR) -> the file that must have a valid Windows
# PE header ("MZ" magic bytes), catching a 0-byte or garbage placeholder
# outright regardless of directory size.
declare -A REQUIRED_PE_EXECUTABLES=(
  ["browser/chromium-1228/chrome-win64/chrome.exe"]=1
  ["browser/chromium_headless_shell-1228/chrome-headless-shell-win64/chrome-headless-shell.exe"]=1
  ["driver/node.exe"]=1
)

# path (relative to BUNDLE_DIR) -> minimum plausible *directory* size in
# bytes for a genuine download, chosen well below real sizes (chrome-win64
# ~280MB, chrome-headless-shell-win64 ~230MB, driver ~100MB) so this only
# trips on an obviously-hollowed-out placeholder, not a slightly
# older/newer upstream build.
declare -A REQUIRED_DIR_SIZES=(
  ["browser/chromium-1228/chrome-win64"]=150000000
  ["browser/chromium_headless_shell-1228/chrome-headless-shell-win64"]=100000000
  ["driver"]=50000000
)

# Files Playwright's installer insists on fetching alongside chromium but
# that this scraper never actually invokes (no video recording => no
# ffmpeg; no --with-deps host validation => no winldd), so they are shipped
# as intentional empty placeholders. If either of these ever becomes
# genuinely needed, move it into REQUIRED_PE_EXECUTABLES /
# REQUIRED_DIR_SIZES above instead of leaving it here.
PLACEHOLDER_OK=(
  "browser/ffmpeg-1011/ffmpeg-win64.exe"
  "browser/winldd-1007/PrintDeps.exe"
)

# Every browser package needs its INSTALLATION_COMPLETE marker, or
# Playwright will try to (re-)download it over the network on first launch.
INSTALL_MARKERS=(
  "browser/chromium-1228/INSTALLATION_COMPLETE"
  "browser/chromium_headless_shell-1228/INSTALLATION_COMPLETE"
  "browser/ffmpeg-1011/INSTALLATION_COMPLETE"
  "browser/winldd-1007/INSTALLATION_COMPLETE"
)

fail=0

dir_size() {
  du -sb "$1" 2>/dev/null | cut -f1 || du -sk "$1" | awk '{print $1*1024}'
}

is_pe_executable() {
  local magic
  magic=$(head -c 2 "$1" | od -An -tx1 | tr -d ' \n')
  [[ "$magic" == "4d5a" ]] # "MZ", the DOS/PE header every real .exe starts with
}

for rel in "${!REQUIRED_PE_EXECUTABLES[@]}"; do
  path="$BUNDLE_DIR/$rel"

  if [[ ! -f "$path" ]]; then
    echo "MISSING: $rel" >&2
    fail=1
    continue
  fi

  if ! is_pe_executable "$path"; then
    echo "INVALID PE HEADER (not a real Windows executable, likely a placeholder): $rel" >&2
    fail=1
  fi
done

for rel in "${!REQUIRED_DIR_SIZES[@]}"; do
  path="$BUNDLE_DIR/$rel"
  min_size="${REQUIRED_DIR_SIZES[$rel]}"

  if [[ ! -d "$path" ]]; then
    echo "MISSING DIRECTORY: $rel" >&2
    fail=1
    continue
  fi

  size=$(dir_size "$path")
  if (( size < min_size )); then
    echo "TOO SMALL (likely a placeholder/hollowed-out install, not a real download): $rel is ${size} bytes, expected at least ${min_size}" >&2
    fail=1
  fi
done

for rel in "${PLACEHOLDER_OK[@]}"; do
  path="$BUNDLE_DIR/$rel"
  if [[ ! -f "$path" ]]; then
    echo "MISSING placeholder (should exist, even if empty, so Playwright's install-completeness check is satisfied): $rel" >&2
    fail=1
  fi
done

for rel in "${INSTALL_MARKERS[@]}"; do
  path="$BUNDLE_DIR/$rel"
  if [[ ! -f "$path" ]]; then
    echo "MISSING install marker (Playwright will try to download this over the network without it): $rel" >&2
    fail=1
  fi
done

cli_js="$BUNDLE_DIR/driver/package/cli.js"
if [[ ! -s "$cli_js" ]]; then
  echo "MISSING or empty: driver/package/cli.js" >&2
  fail=1
fi

if (( fail )); then
  echo "Playwright bundle verification FAILED." >&2
  exit 1
fi

echo "Playwright bundle verification OK: ${#REQUIRED_PE_EXECUTABLES[@]} PE executables valid, ${#REQUIRED_DIR_SIZES[@]} package directories at expected size, ${#PLACEHOLDER_OK[@]} intentional placeholders present, ${#INSTALL_MARKERS[@]} install markers present."
