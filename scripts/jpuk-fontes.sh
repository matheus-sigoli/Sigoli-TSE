#!/bin/bash
# Japão (ADR 0064): nomes dos municípios em letras latinas pelo código JIS — KEN_ALL_ROME do Japan Post → ./out
set -u; mkdir -p out/jp; cd out
UA="Mozilla/5.0 (X11; Linux x86_64) SigoliTSE/1.0 (+https://github.com/matheus-sigoli/Sigoli-TSE)"
baixa() { curl -sS -L -m 300 -A "$UA" -o "$2" "$1" -w "$1 %{http_code} %{size_download}\n"; }
for p in zipcode/download.html zipcode/dl/roman-zip.html zipcode/dl/kogaki-zip.html zipcode/dl/utf-zip.html; do baixa "https://www.post.japanpost.jp/$p" "jp/$(basename $p)"; done
grep -ohE 'href="[^"]*\.zip"' jp/*.html | sed 's/href="//;s/"$//' | sort -u | tee jp/zips.txt
for u in $(grep -iE "rome|roman|utf_ken_all|ken_all" jp/zips.txt | head -4); do
  case $u in http*) url=$u;; /*) url=https://www.post.japanpost.jp$u;; *) url=https://www.post.japanpost.jp/zipcode/dl/$u;; esac
  baixa "$url" "jp/$(basename $u)"
done
ls -la jp
