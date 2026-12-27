# 0105 — Senador 1986 em São Paulo por zona eleitoral; logos do PTB e do PTN (1945–1965)

## Contexto
A planilha do acervo «senador-1986-no-brasil-por-zonas-eleitorais.csv» já alimentava o Senador de 1986 por município
(scripts/extrair/acervo-senador-zonas.py). Ela traz a capital de São Paulo nas suas 35 zonas, com a mesma numeração da
malha das zonas de 1985 a 1992 do acervo (ADR 0100). Nas outras cidades com mais de uma zona (Curitiba e outras do PR em
1986, Fortaleza em 1990) não há desenho das zonas da época, e SP 1990 não tem a coluna de Guilherme Afif Domingos.

O Matheus também apontou que, na República Populista, a logo do PTB aparecia no PTN e a do PTN não existia.

## Decisão
- `scripts/sp-senador-1986-zonas.py`: `public/data/1986/senador/1/zonas-cidade/sp.json` (35 zonas da capital e, fora dela,
  cada município como uma área) e `public/geo/1986/zonas-cidade/sp.json` (zonas da malha de 1985–1992 + municípios da malha
  de 1986). A soma das zonas confere com a capital no arquivo do estado, e cada município com o seu.
- `anos.ts`: 1986 troca `semZonas` por `zonasSo` (Senador, SP) e `zonasDe` (crédito no rodapé).
- Logos: `PTB-1945-1965.webp` (novo) e `PTN-1945-1965.webp` (trocado), da pasta «Cores e logos/Logos/Brasil/Republica Populista».

## Consequências
- 2 arquivos novos no Worker de dados e 1 logo nova no site.
