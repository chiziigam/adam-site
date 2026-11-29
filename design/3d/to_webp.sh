#!/bin/sh
# usage: design/3d/to_webp.sh ~/Developer/cue-render/full cue/turntable
set -e
src=$1; dst=$2
for way in sand chalk charcoal; do
  for what in speaker plug; do
    [ "$what" = speaker ] && big=1600 || big=800
    for w in $big $((big / 2)); do
      mkdir -p "$dst/$way/$what-$w"
      for f in "$src/$way/$what"/*.png; do
        cwebp -quiet -q 80 -alpha_q 85 -m 6 -sharp_yuv -resize "$w" 0 "$f" -o "$dst/$way/$what-$w/$(basename "$f" .png).webp"
      done
    done
  done
done
