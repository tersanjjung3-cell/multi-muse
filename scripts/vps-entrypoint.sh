#!/usr/bin/env bash
set -euo pipefail

export DISPLAY="${DISPLAY:-:99}"
export MULTI_MUSE_DATA_DIR="${MULTI_MUSE_DATA_DIR:-/data}"
export MULTI_MUSE_NO_SANDBOX="${MULTI_MUSE_NO_SANDBOX:-1}"
export MULTI_MUSE_DISABLE_GPU="${MULTI_MUSE_DISABLE_GPU:-1}"

mkdir -p "$MULTI_MUSE_DATA_DIR"
rm -f /tmp/.X99-lock /tmp/.X11-unix/X99

Xvfb "$DISPLAY" -screen 0 1440x900x24 -ac +extension GLX +render -noreset &
XVFB_PID=$!

# Wait briefly for X display
for _ in $(seq 1 20); do
  if [ -S /tmp/.X11-unix/X99 ]; then
    break
  fi
  sleep 0.25
done

fluxbox >/dev/null 2>&1 &

if [ "${ENABLE_NOVNC:-1}" = "1" ]; then
  if [ -n "${VNC_PASSWORD:-}" ]; then
    x11vnc -storepasswd "$VNC_PASSWORD" /tmp/vncpass >/dev/null 2>&1
    x11vnc -display "$DISPLAY" -forever -shared -rfbauth /tmp/vncpass -rfbport 5900 >/dev/null 2>&1 &
  else
    x11vnc -display "$DISPLAY" -forever -shared -nopw -rfbport 5900 >/dev/null 2>&1 &
  fi
  websockify --web=/usr/share/novnc/ 6080 localhost:5900 >/dev/null 2>&1 &
fi

cleanup() {
  kill "$XVFB_PID" >/dev/null 2>&1 || true
}
trap cleanup EXIT

exec npx electron . --no-sandbox --disable-gpu
