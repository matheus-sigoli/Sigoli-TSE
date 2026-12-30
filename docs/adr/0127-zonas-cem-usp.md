# 0127 — Zonas de SP desenhadas pelo CEM-USP

## Contexto
O Matheus liberou o site do Centro de Estudos da Metrópole (CEM-USP) e pediu para atualizar as zonas, distritos e locais
com os dados de lá. O CEM publica (CC BY 4.0, com DOI) shapefiles de resultado por zona eleitoral da RMSP (1994–2024), do
estado de SP (2018, 2020, 2022) e das regiões metropolitanas (2018, 2022), além de distritos e locais de votação.

## Decisão
- Download: o container não alcança o site; a lista de links (tirada da página do CEM no navegador do app) está em
  `scripts/cem/lista.txt` e o workflow `cem-fontes.yml` baixa tudo para o ramo `cem-fontes` (zips > 95 MB em pedaços).
- Zonas de SP: `scripts/cem-zonas.py` (shapefile → GeoJSON com id `{ibge}-{zona}`) e `scripts/cem-zonas.mjs` trocam o
  desenho aproximado pelos locais (Voronoi) pelo do CEM em `public/geo/{ano}/zonas-cidade/sp.json` e, quando o CEM tem todas
  as peças da zona, em `zonas/sp.json`:
  - RMSP (39 municípios): 1994–2016 e 2024 (todas as peças casam pelo id; 1994: 3 zonas do CEM que não estão no resultado
    ficam de fora; 1996: só 63 das 93 peças, porque o resultado municipal de 1996 traz parte das cidades sem zona).
  - Estado todo: 2018 e 2020 (780 de 780 peças).
  - 2022 continua com o ZMBRA_2022 (já era do desenho certo).
- Os votos não mudam: continuam do TSE; o CEM entra só com o desenho. Crédito no rodapé do mapa por zona.

## Pendente
- Locais de votação geocodificados do CEM (RMSP 1994–2024; Brasil 2018, 2022 e 2026) e resultado por distrito da RMSP:
  baixados no ramo `cem-fontes`, ainda não usados.
