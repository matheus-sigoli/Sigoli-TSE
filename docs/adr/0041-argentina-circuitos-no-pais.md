# 0041 — Argentina por circuito eleitoral no país todo

## Contexto
Depois do AMBA (ADR 0038), o pedido foi ver a Argentina por circuito, rádio e "tudo que for possível", com duas fontes
novas: o repositório tartagalensis/circuitos_electorales_AR (desenho dos circuitos de 2021 e 2025 por distrito,
CC BY 4.0) e o mapa do Poblaciones (que não abriu daqui). Os resultados por mesa da DINE (escrutínio provisório) estão em
datos.gob.ar para 2019 e 2023; a PASO 2023 deu 404.

## Decisão
- Novo nível **Circuitos** no explorador da Argentina para 2019 (PASO e geral) e 2023 (geral e 2º turno), uma
  província por vez (escolhida em "Onde").
- `scripts/argentina/dine-circuitos.py` roda no GitHub Actions (`ar-fontes.yml`), baixa os zips da DINE pela API do
  datos.gob.ar e soma presidente por circuito; o resultado vai para o ramo `ar-fontes`.
- `scripts/argentina/circuitos.py` casa os circuitos da DINE com os desenhos de 2021 (mesmo código; circuito novo com
  letra vai para o circuito-mãe; em Santa Fe, onde a numeração da DINE de 2023 é outra, a unidade é o número-base) e
  grava `public/data/ar/circ/{eleição}/{província}.json`; `circuitos-malha.mjs` grava `public/geo/ar/circ/{província}.json`.
- As divisas maiores (0,8 px) são as dos departamentos do site; as dos circuitos, 0,05 px (antes 0,1 px).

## Consequências
- Ficam fora do mapa cerca de 1,2% dos votos em 2023 e 0,5% em 2019 (circuitos sem desenho, sobretudo Terra do Fogo,
  cujo desenho é incompleto). O total da província continua sendo o oficial.
- Os desenhos de 2025 do repositório só trazem a Capital; quando houver os demais, dá para trocar a base.
