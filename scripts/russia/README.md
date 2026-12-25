# Rússia (ADR 0083)

1. `.github/workflows/ru-fontes.yml` grava no ramo `ru-fontes` a SAGE (CSV por ano) e o geoBoundaries RUS ADM1/ADM2.
2. Clone `dkobak/elections` (seções 2000–2026) e o ramo `ru-fontes`; ajuste os caminhos no começo dos scripts.
3. `python3 coords.py` (coordenadas das seções), `python3 geo.py` (malha e distrito de cada ponto),
   `python3 montar.py` (presidente e Duma), `python3 montar.py gov 2019 2020 2022 2023` (governadores),
   `python3 pre2000.py` (1996, tabelas da Wikipedia em inglês, do ramo `wiki-fontes`).
4. Malha: um JSON {n1, n3} com as geometrias (longitudes do leste da Tchukotka somadas a 360) e
   `node scripts/paises/malha-simples.mjs prep.json public/geo/ru 0.02 0.002`.
5. Por fim, `python3 scripts/locais-juntar.py ru` (na raiz do projeto): um arquivo de locais por região, com todos os anos
   (ADR 0086).
