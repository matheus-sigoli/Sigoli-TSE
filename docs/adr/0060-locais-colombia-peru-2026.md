# 0060 — Locais de votação: Colômbia e Peru (2º turno de 2026)

## Contexto
Pedido: mapas por local de votação na Colômbia, no Peru e na Alemanha.

## Decisão
- **Colômbia**: resultado de cada puesto (14,4 mil) da pré-contagem da Registraduría (portal `resultadosprecpresidente2026-2v`, nível 6), lido pelo navegador do app no computador do Matheus (o portal recusa nuvem); coordenadas da DIVIPOLE 2026 «GEO» (PDF da Registraduría, `scripts/colombia/divipole-geo.py`). `scripts/colombia/locais-2026.py` → `public/data/co/locais/2026-2t/{dep}.json`. Quase todos os puestos têm ponto.
- **Peru**: resultados mesa a mesa da ONPE publicados pelo projeto aberto `oscarzamora/onpe-scraper-2026-2` (MIT; o site da ONPE bloqueia acesso automatizado), somados por local; ponto da escola de mesmo nome no mesmo distrito do padrão do MINEDU (ESCALE). `scripts/peru/locais-2026.py` → `public/data/pe/locais/2026-2v/{dep}.json`; ~96% dos votos com ponto. Ubigeo da ONPE convertido no do INEI pelos nomes.
- Fontes no ramo `co-preconteo-fontes` (Colômbia) e `lv-fontes` (Peru: arquivos da ONPE e o padrão de escolas resumido).

## Consequências
- 1º turno da Colômbia por local ficou de fora: o portal responde muito devagar (≈ 20 s por arquivo) para 14 mil puestos.
- Alemanha: os resultados por Wahlbezirk existem (Bundeswahlleiterin), mas sem endereços nem contornos nacionais — sem mapa de locais.
