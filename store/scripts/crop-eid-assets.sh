#!/bin/zsh
# Crops the photo regions out of the two design mockups into public/eid/.
# Usage: scripts/crop-eid-assets.sh <landing.png> <boutique.png>
# The mockups are low resolution. Replace the outputs with real photos of the same name when you have them.
set -e
D1=$1; D3=$2; OUT="$(dirname $0)/../public/eid"
crop() { # src name x y w h
  sips -c $6 $5 --cropOffset $4 $3 -s format jpeg -s formatOptions 92 "$1" --out "$OUT/$2.jpg" >/dev/null
}
crop $D1 hero-kids 290 80 444 305
crop $D1 card-boys 24 640 205 225
crop $D1 card-girls 372 640 195 225
crop $D1 offer-mosque 24 1178 250 180
crop $D1 offer-baby 480 1178 232 180
i=1; for cx in 72 173 273 373 472 574 666; do crop $D1 cat-$i $((cx-40)) 462 80 78; i=$((i+1)); done
i=1; for x in 33 207 381 556; do crop $D1 product-$i $x 945 137 142; i=$((i+1)); done
i=1; for cx in 70 302 532; do crop $D1 avatar-$i $((cx-28)) 1518 56 56; i=$((i+1)); done
crop $D3 shop-hero-kids 372 82 486 280
crop $D3 shop-baby 22 1388 250 170
crop $D3 shop-gift 30 1135 100 90
