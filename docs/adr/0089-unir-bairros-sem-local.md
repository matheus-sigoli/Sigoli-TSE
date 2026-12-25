# 0089 — Unir bairros sem local de votação

## Contexto
Na visão por bairros, os bairros sem local de votação ficam cinza (ex.: Belo Horizonte, 256 de ~490). O Matheus pediu
uma opção, no próprio site, para uni-los.

## Decisão
- «Unir bairros sem local de votação» (`?unir=1`, na visão por bairros da cidade ou da região): cada bairro sem resultado
  junta-se ao vizinho com resultado com quem divide a maior divisa (vértices em comum da mesma malha), em ondas, como o
  `juntos.py` faz com os municípios. O bairro vazio pinta e seleciona junto do vizinho (`juntoDe`).
- `src/lib/unirVazios.ts`, no navegador: nada muda nos arquivos.
