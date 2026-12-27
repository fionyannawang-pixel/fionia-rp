#!/bin/zsh
set -eu
cd -- "${0:A:h}"
NODE="$(command -v node || true)"
if [[ ! -x "$NODE" ]]; then
  for bin in /opt/homebrew/bin/node /usr/local/bin/node "$HOME/Library/Application Support/Desktop Commander/Node.js/"*/bin/node(N); do
    if [[ -x "$bin" ]]; then NODE="$bin"; break; fi
  done
fi
if [[ ! -x "$NODE" ]]; then print '需要 Node.js 18.18 或以上版本。'; exit 1; fi
exec "$NODE" lan.mjs
