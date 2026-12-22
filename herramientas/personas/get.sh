#!/bin/sh
# uso: get.sh categoria nombre
R=https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master
mkdir -p av/$2
grep -E "^Assets/Avatars/$1/$2/(Export/$2\.fbx|Textures/.*(color|normal)\.tga)$" files.txt | while read f; do o=av/$2/$(basename "$f"); [ -s "$o" ] || curl -sS -m 300 -o "$o" "$R/$f"; done
ls -la av/$2 | awk '{print $5,$9}' | tail -n +4
