#!/usr/bin/env bash
# Makes the taste quiz photos from downloaded originals.
#
# Usage: bash scripts/quiz-photos.sh <folder of originals>
#
# Each original is named `<photo id>.<ext>` (the ids of `src/domain/taste/quizPhotos.ts`).
# For each one, two WebP files go to `public/quiz/`: `<photo id>-640.webp` and `<photo id>-1280.webp`
# (640 x 480 and 1280 x 960: the middle of the original in 4:3, so that every photo is framed alike).
# Originals in the subfolder `materials`, named `<material id>.<ext>`, become `public/quiz/materials/<id>.webp`
# (400 x 300). Needs `sips` (macOS) and `cwebp` (libwebp). The originals stay outside the repo.
set -euo pipefail

source_dir="${1:?usage: bash scripts/quiz-photos.sh <folder of originals>}"
out_dir="$(cd "$(dirname "$0")/.." && pwd)/public/quiz"
work_dir="$(mktemp -d)"
trap 'rm -rf "$work_dir"' EXIT

command -v sips > /dev/null || { echo "sips not found (macOS only)" >&2; exit 1; }
command -v cwebp > /dev/null || { echo "cwebp not found (brew install webp)" >&2; exit 1; }

# The middle of a picture in 4:3, as a JPEG of the given width.
crop() { # <original> <width> <out>
  local width height
  width="$(sips -g pixelWidth "$1" | awk '/pixelWidth/ {print $2}')"
  height="$(sips -g pixelHeight "$1" | awk '/pixelHeight/ {print $2}')"
  if [ $((width * 3)) -gt $((height * 4)) ]; then width=$((height * 4 / 3)); else height=$((width * 3 / 4)); fi
  sips -s format jpeg -s formatOptions 95 -c "$height" "$width" "$1" --out "$3" > /dev/null
  sips -z $(($2 * 3 / 4)) "$2" "$3" > /dev/null
}

mkdir -p "$out_dir/materials"
count=0
for original in "$source_dir"/*; do
  [ -f "$original" ] || continue
  name="$(basename "$original")"
  id="${name%.*}"
  for size in 640 1280; do
    crop "$original" "$size" "$work_dir/$id-$size.jpeg"
    cwebp -quiet -q "$([ "$size" = 640 ] && echo 46 || echo 58)" -metadata none "$work_dir/$id-$size.jpeg" -o "$out_dir/$id-$size.webp"
  done
  count=$((count + 1))
done

for original in "$source_dir"/materials/*; do
  [ -f "$original" ] || continue
  name="$(basename "$original")"
  id="${name%.*}"
  crop "$original" 400 "$work_dir/$id.jpeg"
  cwebp -quiet -q 45 -metadata none "$work_dir/$id.jpeg" -o "$out_dir/materials/$id.webp"
done

echo "$count photos, $((count * 2)) files in $out_dir"
