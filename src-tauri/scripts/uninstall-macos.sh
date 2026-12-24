#!/usr/bin/env bash
# StatDeck v0.3 — macOS Clean Uninstall & Repair Helper (2 Folders Only)
set -e

APP_DIR="/Applications/StatDeck.app"
DATA_DIR="$HOME/Library/Application Support/io.github.kartiikstar.statdeck"
CACHE_DIR="$HOME/Library/Caches/io.github.kartiikstar.statdeck"
PREFS_FILE="$HOME/Library/Preferences/io.github.kartiikstar.statdeck.plist"

echo "=================================================="
echo "  StatDeck v0.3 — macOS Manager (2 Folders Only)"
echo "=================================================="
echo "  1. App Bundle: $APP_DIR"
echo "  2. App Data:   $DATA_DIR"
echo ""
echo "Choose an action:"
echo "  1) Delete app files ONLY (keep saved settings & skins)"
echo "  2) Complete uninstall (DELETE app + ALL settings, skins & cache)"
echo "  3) Repair / Clear cache only (keeps app & saved settings)"
echo "  4) Cancel"
read -r -p "Select [1-4]: " CHOICE

case "$CHOICE" in
  1)
    pkill -x "StatDeck" 2>/dev/null || true
    if [ -d "$APP_DIR" ]; then
      rm -rf "$APP_DIR"
      echo "Removed $APP_DIR"
    fi
    echo "Done! Saved settings & skins were kept in: $DATA_DIR"
    ;;
  2)
    pkill -x "StatDeck" 2>/dev/null || true
    [ -d "$APP_DIR" ] && rm -rf "$APP_DIR"
    rm -rf "$DATA_DIR" "$CACHE_DIR" "$PREFS_FILE"
    echo "Complete uninstall finished — nothing left behind."
    ;;
  3)
    pkill -x "StatDeck" 2>/dev/null || true
    rm -rf "$CACHE_DIR"
    echo "Cache cleared! Re-open StatDeck from Applications (or reinstall the DMG to replace app files)."
    ;;
  *)
    echo "Canceled — nothing changed."
    ;;
esac
