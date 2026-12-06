# ADR 0027 — Áreas dos locais de votação: malha atualizada do app do Atlas

- Status: Aceita (atualiza a base das ADRs 0012 e 0015)
- Data: 06/12/2026

## Contexto
O autor recebeu do Atlas Eleitoral (@mroctoz) a versão nova do app ("Mapas por local do estado", APK, e a pasta
tse-lv com os GeoPackages por município), com a malha dos locais de votação corrigida.

## Decisão
- A base das áreas de 2026 passa a ser a malha do APK (`assets/www/malha/{UF}.json`, a mesma geometria dos
  GeoPackages de tse-lv/dados/malha). `scripts/apk-locais.py` decodifica (deltas inteiros na policônica SIRGAS 2000,
  meridiano −54°, falso leste 5.000.000 m, falso norte 10.000.000 m, ÷ q) e casa cada área com o local do cadastro de
  2026 pelo nome e bairro na cidade (98% das áreas); se não casar, pelos locais cujo ponto está dentro dela (ou o mais
  próximo). Saída igual à do `gpkg-locais.py`, para o `scripts/areas-gpkg.mjs` montar `public/geo/locais-areas`.
- Os outros anos (2002–2024) refazem a correspondência com `scripts/areas-ano.mjs` (workflow "Áreas dos locais,
  todos os anos").
- Resultado: 83.497 áreas em 5.570 cidades (antes 87.756; a malha nova junta endereços que eram separados).

## Consequências
- O APK não traz o número da zona e do local; conferido com os GeoPackages em Fortaleza, 606 de 613 áreas caem no
  mesmo local (as outras em locais vizinhos renumerados).
