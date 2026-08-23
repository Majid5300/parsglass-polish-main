package bundledpw

import (
	"os"
	"path/filepath"
	"testing"
)

func TestSetIfDirExists(t *testing.T) {
	const envVar = "BUNDLEDPW_TEST_VAR"

	t.Run("sets the var when the directory exists", func(t *testing.T) {
		dir := t.TempDir()

		os.Unsetenv(envVar)

		setIfDirExists(envVar, dir)

		if got := os.Getenv(envVar); got != dir {
			t.Fatalf("got %q, want %q", got, dir)
		}
	})

	t.Run("leaves the var unset when the directory is missing", func(t *testing.T) {
		os.Unsetenv(envVar)

		setIfDirExists(envVar, filepath.Join(t.TempDir(), "does-not-exist"))

		if got, ok := os.LookupEnv(envVar); ok {
			t.Fatalf("expected env var to stay unset, got %q", got)
		}
	})

	t.Run("leaves the var unset when the path is a file, not a directory", func(t *testing.T) {
		os.Unsetenv(envVar)

		file := filepath.Join(t.TempDir(), "a-file")
		if err := os.WriteFile(file, []byte("x"), 0o600); err != nil {
			t.Fatalf("write file: %v", err)
		}

		setIfDirExists(envVar, file)

		if got, ok := os.LookupEnv(envVar); ok {
			t.Fatalf("expected env var to stay unset, got %q", got)
		}
	})
}
