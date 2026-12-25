#!/bin/bash
# Baixa o wikitexto e o HTML de artigos da Wikipedia (lista em scripts/paises/wiki-paginas.txt) para ./out.
# Roda no Actions (wiki-fontes.yml), porque o ambiente de trabalho não alcança a Wikipedia.
mkdir -p out
while read -r t; do
  [ -z "$t" ] && continue
  # "fr:Título" baixa da Wikipedia em francês; sem prefixo, da em espanhol
  w=es; case "$t" in pt:*) w=pt; t=${t#pt:};; fr:*) w=fr; t=${t#fr:};; ru:*) w=ru; t=${t#ru:};; en:*) w=en; t=${t#en:};; esac
  f=$(echo "$t" | tr '/ ' '__')
  t=$(python3 -c 'import sys, urllib.parse; print(urllib.parse.quote(sys.argv[1]))' "$t")
  curl -sS -L -A 'SigoliTSE/1.0 (https://github.com/matheus-sigoli/Sigoli-TSE)' -m 120 -o "out/$f.wiki" "https://$w.wikipedia.org/w/index.php?title=$t&action=raw&redirect=yes"
  curl -sS -L -A 'SigoliTSE/1.0 (https://github.com/matheus-sigoli/Sigoli-TSE)' -m 120 -o "out/$f.html" "https://$w.wikipedia.org/api/rest_v1/page/html/$t?redirect=true"
  echo "$t $(wc -c < out/$f.wiki) $(wc -c < out/$f.html)"
done < scripts/paises/wiki-paginas.txt
