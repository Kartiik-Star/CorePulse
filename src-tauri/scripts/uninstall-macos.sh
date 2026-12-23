#!/usr/bin/env bash
# CorePulse v0.3 — macOS Clean Uninstall (2 Folders Only)
set -e

APP_DIR="/Applications/CorePulse.app"
DATA_DIR="$HOME/Library/Application Support/io.github.kartiikstar.corepulse"
CACHE_DIR="$HOME/Library/Caches/io.github.kartiikstar.corepulse"
PREFS_FILE="$HOME/Library/Preferences/io.github.kartiikstar.corepulse.plist"

echo "CorePulse v0.3 Uninstaller (2-folder layout)"
echo "  1. App Bundle: $APP_DIR"
echo "  2. App Data:   $DATA_DIR"
echo ""
read -r -p "Remove ALL CorePulse files, settings, skins, and cached data? [y/N]: " REPLY

pkill -f "CorePulse" 2>/dev/null || true

if [ -d "$APP_DIR" ]; then
  rm -rf "$APP_DIR"
  echo "Removed $APP_DIR"
fi

if [[ "$REPLY" =~ ^[Yy]$ ]]; then
  rm -rf "$DATA_DIR" "$CACHE_DIR" "$PREFS_FILE"
  echo "Complete removal finished — nothing left behind."
else
  echo "App removed. User settings kept in $DATA_DIR"
fi
