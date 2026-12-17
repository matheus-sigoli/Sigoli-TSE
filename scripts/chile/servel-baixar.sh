#!/bin/bash
# Chile: baixa os arquivos do portal de resultados da SERVEL (elecciones.servel.cl), que a própria página carrega
# (config, territórios com os locais de votação, candidaturas e a votação mesa a mesa por eleição). Roda no Actions.
mkdir -p out
b=https://elecciones.servel.cl
for f in config territorios territorios_ext candidaturas iteracion; do curl -sS -m 300 -o out/$f.zip "$b/$f.zip" && echo "$f $(wc -c < out/$f.zip)"; done
for i in $(seq 1 12); do
  for f in nomina_completa nomina_completa_ext total_votacion; do
    code=$(curl -sS -m 600 -o out/${f}_$i.zip -w '%{http_code}' "$b/${f}_$i.zip")
    if [ "$code" = 200 ] && unzip -tq out/${f}_$i.zip >/dev/null 2>&1; then echo "${f}_$i $(wc -c < out/${f}_$i.zip)"; else rm -f out/${f}_$i.zip; fi
  done
done
ls -la out
