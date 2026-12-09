#!/bin/zsh
# Headless screenshot of a page in this folder. Usage: tools/shot.sh "newtab.html?demo" out.png [width] [height]
set -e
cd "$(dirname "$0")/.."
PORT=${PORT:-8765}
FIXTURE=$(mktemp -d)
cp newtab.{html,css,js} onboarding.{html,css,js} theme.css "$FIXTURE/"
cp -R data lib sample "$FIXTURE/"
python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "$FIXTURE" >/dev/null 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null; rm -rf "$FIXTURE"' EXIT
sleep 1
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --disable-gpu --hide-scrollbars \
  --force-prefers-color-scheme=${SCHEME:-light} --virtual-time-budget=4000 \
  --window-size=${3:-1440},${4:-900} --screenshot="$2" "http://localhost:$PORT/$1" 2>/dev/null
