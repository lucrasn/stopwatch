#!/usr/bin/env bash
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
target="${1:-$HOME/.local/share/gnome-shell/extensions/stopwatch-time@lucrasn.github.com}"

if [[ $# -eq 0 ]]; then
  version="$(gnome-shell --version)"
  [[ "$version" == *" 42."* ]] || { echo "Esta variante requer GNOME Shell 42; encontrado: $version" >&2; exit 2; }
fi

install -d -m 700 "$target"
for file in session.js queue.js stylesheet.css; do
  install -m 644 "$here/$file" "$target/$file"
done
install -m 644 "$here/gnome42/misc.js" "$target/misc.js"
install -m 644 "$here/gnome42/extension.js" "$target/extension.js"
install -m 644 "$here/gnome42/metadata.json" "$target/metadata.json"
echo "Variante GNOME 42 instalada em $target"
echo "Reinicie a sessão GNOME e então execute: gnome-extensions enable stopwatch-time@lucrasn.github.com"
