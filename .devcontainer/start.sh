#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
umask 077
mkdir -p .private
if curl -fsS http://127.0.0.1:8080/ 2>/dev/null | grep -q '<title>FIONIA'; then exit 0; fi
PORT=8080 nohup node server.mjs </dev/null >.private/server.log 2>&1 &
pid=$!
for n in {1..40}; do
  if curl -fsS http://127.0.0.1:8080/ 2>/dev/null | grep -q '<title>FIONIA'; then
    echo 'FIONIA · Open private port 8080'
    exit 0
  fi
  kill -0 "$pid" 2>/dev/null || break
  sleep .25
done
echo 'FIONIA failed to start. Check .private/server.log.' >&2
exit 1
