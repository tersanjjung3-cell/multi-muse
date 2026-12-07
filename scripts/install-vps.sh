#!/usr/bin/env bash
set -euo pipefail

# One-command installer for Ubuntu / Debian VPS
# Usage: sudo bash scripts/install-vps.sh

if [ "$(id -u)" -ne 0 ]; then
  echo "Jalankan sebagai root / sudo: sudo bash scripts/install-vps.sh"
  exit 1
fi

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DATA_DIR="${MULTI_MUSE_DATA_DIR:-/var/lib/multi-muse}"

echo "[1/5] Menginstal dependensi sistem Linux untuk Electron + Xvfb + noVNC..."
apt-get update
apt-get install -y --no-install-recommends \
  ca-certificates curl gnupg dbus fluxbox xvfb x11vnc novnc websockify \
  libgtk-3-0 libnss3 libasound2t64 libgbm1 libxss1 libxtst6 libxshmfence1 \
  || apt-get install -y --no-install-recommends \
  ca-certificates curl gnupg dbus fluxbox xvfb x11vnc novnc websockify \
  libgtk-3-0 libnss3 libasound2 libgbm1 libxss1 libxtst6 libxshmfence1

if ! command -v node >/dev/null 2>&1 || [ "$(node -v | sed 's/v//' | cut -d. -f1)" -lt 20 ]; then
  echo "[2/5] Menginstal Node.js 22 LTS..."
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
else
  echo "[2/5] Node.js sudah tersedia: $(node -v)"
fi

echo "[3/5] Menginstal package npm dan membangun Multi Muse..."
cd "$APP_DIR"
npm ci
npm run build
chmod +x scripts/vps-entrypoint.sh

echo "[4/5] Menyiapkan direktori data persisten di $DATA_DIR..."
mkdir -p "$DATA_DIR"

echo "[5/5] Membuat service systemd multi-muse.service..."
cat >/etc/systemd/system/multi-muse.service <<EOF
[Unit]
Description=Multi Muse Headless Desktop & iPhone Remote Companion
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=$APP_DIR
Environment=MULTI_MUSE_DATA_DIR=$DATA_DIR
Environment=MULTI_MUSE_NO_SANDBOX=1
Environment=MULTI_MUSE_DISABLE_GPU=1
Environment=ENABLE_NOVNC=1
ExecStart=/usr/bin/env bash $APP_DIR/scripts/vps-entrypoint.sh
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable --now multi-muse.service

echo ""
echo "=================================================="
echo "Multi Muse berhasil diinstal & berjalan di VPS!"
echo "- Cek status service : systemctl status multi-muse"
echo "- Cek log            : journalctl -u multi-muse -f"
echo "- Mobile Remote URL  : http://<IP_VPS_atau_Tailscale>:3847"
echo "- noVNC Web Desktop  : http://127.0.0.1:6080/vnc.html (gunakan SSH/Tailscale tunnel)"
echo "=================================================="
