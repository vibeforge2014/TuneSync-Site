#!/bin/bash
# Small copies of the images that pages show small. Run after adding or replacing
# a cover or a screenshot (needs cwebp): bash scripts/image-variants.sh
set -euo pipefail
cd "$(dirname "$0")/../public"

mkdir -p covers/480
for f in covers/*.webp; do cwebp -quiet -q 82 -m 6 -resize 480 0 "$f" -o "covers/480/$(basename "$f")"; done

for dir in screenshots/zh-CN screenshots/en; do
  mkdir -p "$dir/720"
  for f in "$dir"/*.webp; do cwebp -quiet -q 84 -m 6 -resize 720 0 "$f" -o "$dir/720/$(basename "$f")"; done
done

cwebp -quiet -q 90 -m 6 -resize 96 0 logo-dark.png -o logo-96.webp
cwebp -quiet -q 92 -m 6 -resize 512 0 logo-dark.png -o logo-512.webp
