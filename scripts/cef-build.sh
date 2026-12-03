#!/usr/bin/env bash
# Our own Kaze build with Cef's control socket (branch local/cef; prod stays the public release).
#
#   scripts/cef-build.sh            build and install as ~/.local/bin/kaze
#   scripts/cef-build.sh --rebase   first rebase local/cef onto prod (after a release)
#
# The same release build the AUR recipe makes (`--features tauri/custom-protocol`),
# plus `cef-control`. The pacman /usr/bin/kaze is left alone; ~/.local/bin comes
# first on PATH. The AppImage that was there is kept once as kaze-<version>.AppImage.bak.
set -euo pipefail

cd "$(dirname "$0")/.."
branch=$(git rev-parse --abbrev-ref HEAD)
[[ "$branch" == "local/cef" ]] || { echo "Run this on local/cef (now: $branch)." >&2; exit 1; }

if [[ "${1:-}" == "--rebase" ]]; then
  [[ -z "$(git status --porcelain)" ]] || { echo "Commit or set aside changes before rebasing." >&2; exit 1; }
  git rebase prod
fi

npm ci --no-audit --no-fund
npm run build
(cd src-tauri && cargo build --release --locked --features "tauri/custom-protocol cef-control")

bin="${CARGO_TARGET_DIR:-target}/release/kaze"
[[ -x "$bin" ]] || bin="src-tauri/target/release/kaze"
dest="$HOME/.local/bin/kaze"
mkdir -p "$(dirname "$dest")"
# An AppImage (type 1 or 2) carries "AI" + its type at bytes 8-10 of the ELF header.
if [[ -f "$dest" ]] && [[ "$(head -c 10 "$dest" | tail -c 2)" == "AI" ]]; then
  version=$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' package.json | head -1)
  backup="$HOME/.local/bin/kaze-${version:-old}.AppImage.bak"
  [[ -e "$backup" ]] || cp -a "$dest" "$backup"
  echo "Kept the AppImage as $backup"
fi
install -m 755 "$bin" "$dest.new"
mv -f "$dest.new" "$dest"
echo "Installed $(git describe --always --dirty) with cef-control as $dest."
echo "Restart Kaze to use it: quit it from the tray, then start it again."
