#!/bin/bash
# Japão (ADR 0064): leitura (kana) dos municípios pelo código JIS — KEN_ALL do Japan Post → ./out
set -u; mkdir -p out/jp; cd out
UA="Mozilla/5.0 (X11; Linux x86_64) SigoliTSE/1.0 (+https://github.com/matheus-sigoli/Sigoli-TSE)"
curl -sS -L -m 300 -A "$UA" -o jp/ken_all.zip https://www.post.japanpost.jp/zipcode/dl/kogaki/zip/ken_all.zip -w "%{http_code} %{size_download}\n"
ls -la jp
