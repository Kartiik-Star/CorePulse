#!/usr/bin/env bash
# StatDeck v0.3 — Linux Hardware Sensor Setup Helper
# Auto-detects distro package manager & GPU vendor to install matching open-source sensor tools.
set -e

echo "=== StatDeck v0.3 Linux Sensor Setup ==="
GPU_INFO="$(lspci 2>/dev/null | grep -iE 'vga|3d' || true)"
echo "Detected GPUs:"
echo "$GPU_INFO"
echo ""

if command -v apt-get >/dev/null 2>&1; then
  sudo apt-get update
  sudo apt-get install -y lm-sensors nvme-cli mangohud
  if echo "$GPU_INFO" | grep -qi "intel"; then sudo apt-get install -y intel-gpu-tools || true; fi
  if echo "$GPU_INFO" | grep -qi "amd\|radeon"; then sudo apt-get install -y rocm-smi || true; fi
elif command -v dnf >/dev/null 2>&1; then
  sudo dnf install -y lm_sensors nvme-cli mangohud
  if echo "$GPU_INFO" | grep -qi "intel"; then sudo dnf install -y igt-gpu-tools || true; fi
elif command -v pacman >/dev/null 2>&1; then
  sudo pacman -S --needed --noconfirm lm_sensors nvme-cli mangohud
  if echo "$GPU_INFO" | grep -qi "intel"; then sudo pacman -S --needed --noconfirm intel-gpu-tools || true; fi
else
  echo "Install lm-sensors, nvme-cli, and mangohud using your distro package manager."
fi

if command -v sensors-detect >/dev/null 2>&1; then
  echo "Probing motherboard hwmon sensors..."
  sudo sensors-detect --auto || true
fi

echo ""
echo "Done! Restart StatDeck to read all newly detected hwmon, NVMe, and GPU sensors."
