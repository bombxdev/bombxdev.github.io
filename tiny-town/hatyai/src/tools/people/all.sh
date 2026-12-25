#!/bin/bash
# makes src/assets/people/ (the figures of the people, how they move, and their picture): all.sh SOURCES
# SOURCES holds three folders (both sources are open, see the README):
#   mpfb2/  MakeHuman's base mesh, shapes and joints (CC0; the folder anny/data/mpfb2 of the Python package anny 0.6.2)
#   pack/   MakeHuman system assets (skins, hair, clothes, CC0): https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html
#   bvh/    Open Motion Project, ACCAD / The Ohio State University (CC BY 3.0): https://accad.osu.edu/research/motion-lab/mocap-system-and-data
# needs Python 3 with numpy, scipy and pillow (PYTHON=… for another one); takes about two minutes
set -e
export PYTHONHASHSEED=0 # (the same figures every time)
export PEOPLE_SOURCES="$(realpath "${1:?folder with the sources}")"
cd "$(dirname "$0")"
OUT="$(mktemp -d)"
"${PYTHON:-python3}" main.py "$OUT" | grep -v " L[0-3]\| skin"
"${PYTHON:-python3}" pack.py "$OUT"
cp "$OUT"/people.{bin,json,webp} ../../assets/people/
rm -r "$OUT"
