# 0059 — Alemanha: Bundestag e europeias por estado, Kreis e município

## Contexto
Pedido: a Alemanha "completa", com german-elections.com como referência. O site é o painel do GERDA (German Election Database, CC BY 4.0, github.com/awiedem/german_election_data), que reúne os arquivos oficiais da Bundeswahlleiterin.

## Decisão
- Fontes no ramo `de-fontes` (workflow `de-fontes.yml`: os arquivos do GERDA ficam em Git LFS e só descem no Actions).
- `scripts/alemanha/montar.py` grava `public/data/de/{zweitstimme,erststimme,europeias}/{eleicao}.json`:
  - 1980–2025 e europeias 2009–2024: por município com os limites de 2021 (arquivos `*_harm_21`); votos = parcela × válidos; Kreis e Land somados dos municípios.
  - 1949–1976 (e o 1º voto de 1987, que o GERDA não tem por município): por Wahlkreis, somado por Land.
  - Partidos com < 0,3% no país e < 5% em todos os Länder: «Outros».
- Malha: VG250 de 2021 do BKG (o mesmo do GERDA), `scripts/alemanha/malha.sh` → `public/geo/de/pais.json` (Länder, Kreise, municípios) e um arquivo por Land.
- País novo no explorador simples (`src/lib/alemanha.ts`), com três "cargos" (2º voto, 1º voto, europeias). Ids: AGS (Land 2 dígitos, Kreis 5, município 8).

## Consequências
- Sem malha histórica: antes de 1980 só por estado; 1980–1987 só a Alemanha Ocidental.
- Locais de votação: a Bundeswahlleiterin publica o resultado de cada Wahlbezirk (ramo `de-fontes/wbz`, 2021 e 2025), mas não há contornos nem endereços nacionais — fica para quando houver malha por cidade.
