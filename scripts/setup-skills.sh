#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .tools .agents/skills

checkout() {
  local repo="$1" rev="$2" dir=".tools/${1##*/}"
  shift 2
  if [[ ! -e "$dir" ]]; then
    git init -q "$dir"
    git -C "$dir" remote add origin "https://github.com/$repo.git"
    git -C "$dir" sparse-checkout set "$@"
    git -C "$dir" fetch --quiet --depth=1 --filter=blob:none origin "$rev"
    git -C "$dir" checkout --quiet --detach "$rev"
  fi
  if [[ "$(git -C "$dir" rev-parse HEAD)" != "$rev" ]]; then
    echo "Unexpected revision in $dir. Preserve local changes and move it aside before retrying." >&2
    exit 1
  fi
}

link_skill() {
  local target="../../$1" dest=".agents/skills/$2"
  test -s "$1/SKILL.md"
  if [[ ! -L "$dest" ]]; then ln -s "$target" "$dest"; fi
  test "$(readlink "$dest")" = "$target"
}

checkout crsolver/claude-pxl 21fee41f7ecce00bc868d7567f24ffd0f3acc8fa bin src types examples
checkout patch-gg/pixelfx 5294518ce7c72e48b6100a744596e0acf57f2826 skills src tools docs
checkout xikhar/pixelcore d6ed15e496217985402e6ef0f6c37bb6d35d7b42 skills
checkout phaserjs/phaser f23171b8caf432b53c2600fe4bfdb40a608ea08e skills
link_skill node_modules/ultracite/skills/ultracite ultracite
link_skill .tools/claude-pxl pxl-pixel-art
link_skill .tools/pixelfx/skills/pixelfx pixelfx
link_skill .tools/pixelcore/skills/pixelcore pixelcore
for file in .tools/phaser/skills/*/SKILL.md; do
  folder="$(dirname "$file")"
  link_skill "$folder" "$(basename "$folder")"
done
echo "Local art and Phaser skills ready."
