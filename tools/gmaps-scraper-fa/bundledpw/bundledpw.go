// Package bundledpw points Playwright at a Chromium browser and driver
// shipped next to the executable, instead of letting it try to download
// them at runtime.
//
// By default, playwright-go downloads a Node.js binary + the playwright-core
// npm package (the "driver") on first run, and then has the driver download
// a Chromium build (the "browser") from Playwright's own CDN. Both of those
// hosts can be unreachable for a user behind a restrictive firewall or under
// sanctions, even when the rest of the internet works fine for them -- which
// is exactly the situation this tool is built for. Since the standalone exe
// already needs a real internet connection to reach Google Maps, the browser
// and driver are downloaded once at build time and bundled into the
// distributed zip instead, so a user never needs to reach those specific
// hosts just to start a search.
package bundledpw

import (
	"os"
	"path/filepath"
)

// browserSubdir and driverSubdir are the directory names, next to the
// executable, that useBundledAssets looks for.
const (
	browserSubdir = "browser"
	driverSubdir  = "driver"
)

// Environment variable names read by playwright-go / the Playwright CLI to
// override where it looks for the browser and driver, instead of their
// default (and network-dependent) locations.
const (
	envBrowsersPath = "PLAYWRIGHT_BROWSERS_PATH"
	envDriverPath   = "PLAYWRIGHT_DRIVER_PATH"
)

// Apply points Playwright at a bundled browser/driver directory next to the
// executable, if present, by setting the corresponding environment
// variables. It must be called before any Playwright install/run call
// (scrapemateapp's JS fetcher calls playwright.Install() the first time a
// job actually runs a browser, so calling this once at process startup is
// early enough). Missing subdirectories are left alone so the normal
// download-on-demand behaviour still applies when the bundle isn't present
// (e.g. a plain `go run .` during development).
func Apply() {
	exeDir, err := ExecutableDir()
	if err != nil {
		return
	}

	setIfDirExists(envBrowsersPath, filepath.Join(exeDir, browserSubdir))
	setIfDirExists(envDriverPath, filepath.Join(exeDir, driverSubdir))
}

// ExecutableDir returns the directory containing the running executable,
// resolving symlinks so a shortcut or junction doesn't change the answer.
// It is also used (outside this package) to anchor the default data folder
// to the executable's own location rather than the current working
// directory, which otherwise varies depending on how the exe was launched
// (double-click vs. a shortcut with a different "Start in" folder vs. a
// terminal) and would scatter a user's job history/output across different
// folders between runs.
func ExecutableDir() (string, error) {
	exe, err := os.Executable()
	if err != nil {
		return "", err
	}

	if resolved, err := filepath.EvalSymlinks(exe); err == nil {
		exe = resolved
	}

	return filepath.Dir(exe), nil
}

func setIfDirExists(envVar, dir string) {
	info, err := os.Stat(dir)
	if err != nil || !info.IsDir() {
		return
	}

	_ = os.Setenv(envVar, dir)
}
