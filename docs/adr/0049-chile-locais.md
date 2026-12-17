# 0049 — Chile: presidencial de 2025 por local de votação

## Contexto
O Matheus achou o relatório Power BI da SERVEL da 2ª votação de 2025. Ele tem um botão «Descargar datos de elección»
que aponta para pacotes xlsx num bucket público (recursos-powerbi), com a votação e a participação mesa a mesa nas duas
votações de 2025. O modelo do relatório tem colunas de latitude e longitude dos locais, mas elas vêm vazias, e a camada
de locais da IDE Chile/SERVEL no ArcGIS não é pública.

## Decisão
- `scripts/chile/servel-baixar.sh` e `escolas-baixar.sh` (workflow «Fontes Chile (SERVEL)», ramo `cl-servel`) baixam os
  pacotes da SERVEL e o diretório georreferenciado de escolas, jardins e ensino superior do Mineduc (camada
  EQUIPAMIENTOS no ArcGIS da IDE).
- `scripts/chile/locais.py` soma as mesas por local (inscritos, votantes, brancos, nulos, candidatos) e põe cada local
  no ponto da escola de mesmo nome na mesma comuna (rapidfuzz token_set_ratio ≥ 88 e ao menos uma palavra própria em
  comum). Sem par, o local fica sem ponto (≈10% dos votos), mas os votos continuam na comuna.
- Novo nível do explorador simples, `lv` (Locais), só dentro de uma região: as comunas de fundo, os locais como círculos
  do tamanho do eleitorado (como os locais do Brasil). Dados em `public/data/cl/locais/{eleicao}/{regiao}.json`.

## Consequências
- Chile 2025 por local nas duas votações (~3.400 locais, ~1 MB).
- Para outras eleições do Chile vale o mesmo, se a SERVEL publicar os pacotes (os de 2021 não estão no bucket).
