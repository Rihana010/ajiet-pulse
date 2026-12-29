#!/usr/bin/env bash
# AJIET Pulse - start the app (creates the demo database on first run)
set -e
cd "$(dirname "$0")"
PORT="${PORT:-8000}"
[ -f data/ajiet.db ] || python3 server/seed.py
echo
echo "  AJIET Pulse"
echo "  parent app  →  http://localhost:${PORT}/"
echo "  staff panel →  http://localhost:${PORT}/admin"
echo "  demo parent   9845012345  (OTP shown on screen)"
echo "  demo faculty  AJ-FAC-124 / ajiet@123"
echo
PORT="$PORT" exec python3 server/app.py
