#!/bin/bash
# bakes and packs: all.sh [clips]
cd "$(dirname "$0")"; P=../venv/bin/python
$P main.py out > out/main.log 2>&1 || { tail -20 out/main.log; exit 1; }
grep -v " L[0-3]\| skin" out/main.log
$P pack.py out 2>&1 | grep -v "Male\|Female\|down {"
