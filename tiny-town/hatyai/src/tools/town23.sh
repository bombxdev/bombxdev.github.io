#!/bin/bash
# town23.sh WORK PLAN_BEFORE OUT THREE.module.min.js: the houses, shops and sights of version 23, step by step: as town22.sh, and after
# each of its three parts what has changed up to the end of 2026 (the folder now/).
#   HATYAI_NOW   a folder with the signs of life of the shops, as they were at the end of December 2026 (now/proof.py lists the files)
#   PLAN_BEFORE  the plan they are put into (output/hatyai-plan-v21.json)
#   WORK         a folder outside the repository for what is fetched and worked out on the way. These have to be there first:
#     h_2023.npy, p_2023.npy   python3 heights/grab.py                                    (HATYAI_WORK=WORK; Google Open Buildings 2.5D)
#     outlines.json            python3 heights/overture_buildings.py KEYS WORK/outlines.json     (Overture Maps, buildings)
#     places.json              python3 shops/overture_places.py KEYS WORK/places.json            (Overture Maps, places)
#     osm-buildings.json       Overpass with the query of: python3 places.py --query buildings   (OpenStreetMap)
#     sign-areas.json          (made here if it is missing)
# Needs Python with numpy, scipy, shapely, pyproj, rasterio (PYTHON=…), and Playwright with a Chromium. It takes some minutes
: "${HATYAI_NOW:?the folder with the signs of life (now/proof.py)}"
set -e
W=$(realpath "$1") BEFORE=$(realpath "$2") OUT=$(realpath -m "$3") THREE=$(realpath "$4") PY=${PYTHON:-python3}
export HATYAI_WORK=$W
cd "$(dirname "$0")"
cp "$BEFORE" "$W/plan-before.json"
# ---- the houses: where they stand and how high they are
[ -f "$W/sign-areas.json" ] || node page_facts.cjs "$W/plan-before.json" "$THREE" areas "$W/sign-areas.json"
$PY heights/shift.py | tail -1     # how far the outlines of the map lie beside what the satellites saw
$PY heights/known.py | sed -n 1p     # the houses whose number of floors OpenStreetMap knows
$PY heights/measure.py | tail -1   # what the height data has inside each outline
$PY heights/signed.py | tail -1    # the houses that carry a sign made by hand
$PY heights/houses.py | tail -2    # -> plan-houses.json
mv "$W/plan-houses.json" "$W/plan-houses-2023.json"                      # (the height data is of 2023; since then …
$PY -W ignore now/houses.py "$W/plan-houses-2023.json" "$W/plan-houses.json" | tail -1   # … some were built, others pulled down)
# ---- the shops: what there is, where it is, and which bay of which house it gets
node page_facts.cjs "$W/plan-houses.json" "$THREE" walls "$W/walls.json" "$W/cut.json"
$PY -W ignore shops/bays.py | sed -n 1p
$PY -W ignore shops/clean.py | sed -n 1p
$PY -W ignore shops/merge.py | sed -n 1p
$PY -W ignore now/shops.py | sed -n 1p                                    # -> living.json: those that are still there, and the new ones
$PY -W ignore shops/assign.py "$W/living.json" | sed -n 1p
$PY heights/towers.py "$W/plan-houses.json" "$W/cut.json" "$W/towers.json" | tail -1   # the names along the tops of the towers
$PY shops/into_plan.py "$OUT"
$PY shops/thai_names.py "$OUT"     # Thai names for what the map only has in English
# ---- the places a visitor comes for
$PY sights/sights.py "$OUT"        # พระโพธิสัตว์กวนอิม ท้าวมหาพรหม กระเช้าลอยฟ้า หอดูดาว
$PY sights/chedis.py "$OUT"        # เจดีย์สเตนเลส และเจดีย์ชเวดากองจำลอง
$PY sights/khok.py "$OUT"          # วัดโคกสมานคุณ
$PY sights/markets.py "$OUT"       # แผงค้า ตุ๊กตุ๊ก โคมไฟ และลานของตลาด
$PY sights/starts.py "$OUT"        # where the drive begins at each of them
$PY heights/stout.py "$OUT"        # no small house by itself stands there like a tower
$PY sights/finish.py "$OUT"
$PY -W ignore now/labels.py "$OUT" | sed -n 1p   # the names on the map, the large signs, grounds and new sights of 2026
# (then the letters of the boards: src/scripts/fonts.py, and the raised ones: src/scripts/letters.mjs)
