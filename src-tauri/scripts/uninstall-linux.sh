#!/usr/bin/env bash
# CorePulse v0.3 — Linux Clean Uninstall (2 Folders Only)
set -e

DATA_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/io.github.kartiikstar.corepulse"
CONFIG_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/io.github.kartiikstar.corepulse"
CACHE_DIR="${XDG_CACHE_HOME:-$HOME/.cache}/io.github.kartiikstar.corepulse"
APP_BIN="$HOME/.local/bin/corepulse"
DESKTOP_FILE="$HOME/.local/share/applications/corepulse.desktop"

echo "CorePulse v0.3 Uninstaller (2-folder layout)"
echo "  1. App Binary / Package: $APP_BIN (or /usr/bin/corepulse)"
echo "  2. App Data Folder:      $DATA_DIR"
echo ""
read -r -p "Remove ALL CorePulse files, settings, skins, and cached data? [y/N]: " REPLY

pkill -f "corepulse" 2>/dev/null || true
rm -f "$APP_BIN" "$DESKTOP_FILE"

if command -v dpkg >/dev/null 2>&1 && dpkg -s corepulse >/dev/null 2>&1; then
  echo "Removing deb package (may prompt for sudo)..."
  sudo dpkg -r corepulse || true
fi

if [[ "$REPLY" =~ ^[Yy]$ ]]; then
  rm -rf "$DATA_DIR" "$CONFIG_DIR" "$CACHE_DIR"
  echo "Complete removal finished — nothing left behind."
else
  echo "App removed. User settings kept in $DATA_DIR"
fi
