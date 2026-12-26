#!/usr/bin/env bash
# StatDeck v0.3 — Linux Clean Uninstall & Repair Helper (2 Folders Only)
set -e

DATA_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/io.github.kartiikstar.statdeck"
CONFIG_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/io.github.kartiikstar.statdeck"
CACHE_DIR="${XDG_CACHE_HOME:-$HOME/.cache}/io.github.kartiikstar.statdeck"
APP_BIN="$HOME/.local/bin/statdeck"
DESKTOP_FILE="$HOME/.local/share/applications/statdeck.desktop"
AUTOSTART_1="${XDG_CONFIG_HOME:-$HOME/.config}/autostart/statdeck.desktop"
AUTOSTART_2="${XDG_CONFIG_HOME:-$HOME/.config}/autostart/StatDeck.desktop"

remove_app() {
  pkill -x "statdeck" 2>/dev/null || pkill -x "StatDeck" 2>/dev/null || true
  sleep 0.3
  rm -f "$APP_BIN" "$DESKTOP_FILE" "$AUTOSTART_1" "$AUTOSTART_2"
  if command -v dpkg >/dev/null 2>&1 && dpkg -s statdeck >/dev/null 2>&1; then
    echo "Removing .deb package (may prompt for sudo)..."
    sudo dpkg -r statdeck || true
  fi
  if command -v rpm >/dev/null 2>&1 && rpm -q statdeck >/dev/null 2>&1; then
    echo "Removing .rpm package (may prompt for sudo)..."
    sudo rpm -e statdeck || true
  fi
}

echo "=================================================="
echo "  StatDeck v0.3 — Linux Manager (2 Folders Only)"
echo "=================================================="
echo "  1. App Binary / Package: /usr/bin/statdeck (or $APP_BIN / your .AppImage)"
echo "  2. App Data Folder:      $DATA_DIR"
echo ""
echo "Choose an action:"
echo "  1) Delete app files ONLY (keep saved settings & skins)"
echo "  2) Complete uninstall (DELETE app + ALL settings, skins & cache)"
echo "  3) Repair / Clear cache only (keeps app & saved settings)"
echo "  4) Cancel"
read -r -p "Select [1-4]: " CHOICE

case "$CHOICE" in
  1)
    remove_app
    echo "Done! Saved settings & skins were kept in: $DATA_DIR"
    echo "(If you used an .AppImage file, delete that .AppImage file manually.)"
    ;;
  2)
    remove_app
    rm -rf "$DATA_DIR" "$CONFIG_DIR" "$CACHE_DIR"
    echo "Complete uninstall finished — nothing left behind."
    echo "(If you used an .AppImage file, delete that .AppImage file manually.)"
    ;;
  3)
    pkill -x "statdeck" 2>/dev/null || pkill -x "StatDeck" 2>/dev/null || true
    rm -rf "$CACHE_DIR"
    echo "Cache cleared! Re-launch StatDeck-v0.3-Linux-Portable.AppImage (or reinstall the .deb / .rpm)."
    ;;
  *)
    echo "Canceled — nothing changed."
    ;;
esac
