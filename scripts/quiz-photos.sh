#!/usr/bin/env bash
# Makes the taste quiz photos from downloaded originals.
#
# Usage: bash scripts/quiz-photos.sh <folder of originals>
#
# Each original is named `<photo id>.<ext>` (the ids of `src/domain/taste/quiz.ts`).
# For each one, two WebP files go to `public/quiz/`: `<photo id>-640.webp` and `<photo id>-1280.webp`
# (the longer side in pixels). Needs `sips` (macOS) and `cwebp` (libwebp). The originals stay outside the repo.
set -euo pipefail

source_dir="${1:?usage: bash scripts/quiz-photos.sh <folder of originals>}"
out_dir="$(cd "$(dirname "$0")/.." && pwd)/public/quiz"
work_dir="$(mktemp -d)"
trap 'rm -rf "$work_dir"' EXIT

command -v sips > /dev/null || { echo "sips not found (macOS only)" >&2; exit 1; }
command -v cwebp > /dev/null || { echo "cwebp not found (brew install webp)" >&2; exit 1; }

mkdir -p "$out_dir"
count=0
for original in "$source_dir"/*; do
  [ -f "$original" ] || continue
  name="$(basename "$original")"
  id="${name%.*}"
  for size in 640 1280; do
    sips -s format jpeg -s formatOptions 95 -Z "$size" "$original" --out "$work_dir/$id-$size.jpeg" > /dev/null
    cwebp -quiet -q 75 -metadata none "$work_dir/$id-$size.jpeg" -o "$out_dir/$id-$size.webp"
  done
  count=$((count + 1))
done

echo "$count photos, $((count * 2)) files in $out_dir"
