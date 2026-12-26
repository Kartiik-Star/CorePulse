#!/usr/bin/env bash
# StatDeck v0.3 — macOS Hardware Sensor Setup Helper (Apple Silicon & Intel)
# Installs MIT open-source sensor helpers matching your Mac architecture via Homebrew.
set -e

echo "=== StatDeck v0.3 macOS Sensor Setup ==="
if ! command -v brew >/dev/null 2>&1; then
  echo "Homebrew is required. Install it from https://brew.sh and re-run this script."
  exit 1
fi

ARCH="$(uname -m)"
if [ "$ARCH" = "arm64" ]; then
  echo "Apple Silicon detected — installing macmon (MIT, zero-sudo CPU/GPU temps & power)..."
  brew install vladkens/tap/macmon
else
  echo "Intel Mac detected — installing osx-cpu-temp (MIT SMC CPU temp reader)..."
  brew install osx-cpu-temp
fi

echo ""
echo "Done! StatDeck automatically picks up the installed sensor helper."
