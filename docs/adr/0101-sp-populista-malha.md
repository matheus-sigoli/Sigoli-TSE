# 0101 — São Paulo 1953–1961 na malha da época (zonas e distritos)

## Contexto
A ADR 0099 desenhou os distritos/subdistritos de 1953, 1955, 1957 e 1961 com os distritos de hoje do IBGE (casados
pelo nome; os que caíam no mesmo distrito apareciam somados, e alguns ficavam sem área). O Matheus pôs na pasta
`Resultado/PBR/SP` do acervo a malha da época (Politicando o Brasil):

- `Distritos Rep Populista/1953.svg`, `1957.svg`, `1961.svg`: um polígono por distrito/subdistrito, com o nome em
  `inkscape:label` (49, 69 e 105 áreas, o mesmo número de unidades da planilha);
- `Zonas Rep Populista/1953.svg`: os distritos de 1953 agrupados (`<g>`) pelas 6 zonas;
- `Zonas Rep Populista/1953 - Sigoli.svg`: as 6 zonas com as áreas juntas.

Pedido: zonas pelo desenho das áreas juntas (com o separado como base), distritos pela malha separada, e 1955 com a
base de 1957.

## Decisão
- `scripts/sp_populista_svg.py` lê os cinco arquivos (todos no mesmo quadro de desenho, sem transformações) e faz uma
  transformação afim só, ajustada pelo desenho de 1961 contra o contorno de **São Paulo + Osasco** (Osasco era
  subdistrito da capital até 1962): IoU 0,985 (`scripts/malha_svg.py`, ADR 0100). As frestas vão para a área vizinha.
- Distritos: cada rótulo do desenho é casado com o nome da planilha (com os apelidos do desenho: "Vial Bela", "Iberapuera",
  "Guaianazes", "Nossa Snhr do Ó", "Vila Dadila"…; em 1957 o polígono de Parelheiros veio com o rótulo "SÉ", o maior dos
  dois "SÉ"). Todos os distritos da planilha têm desenho nos quatro anos. Uma área por unidade, sem somas.
- **1955**: o desenho de 1957; as 49 unidades de 1955 são as de 1953, então os subdistritos criados até 1957 voltam ao
  distrito de 1953 de que saíram (o de maior sobreposição no desenho de 1953).
- **Zonas de 1953, 1955 e 1957**: o desenho das áreas juntas (`1953 - Sigoli.svg`, idêntico à soma dos grupos do
  `1953.svg`). O desenho põe 5 subdistritos numa zona diferente da que a planilha ("Voto é Memória") dá: Santo Amaro
  (planilha Centro-Sul, desenho Sudeste-Sul), Bom Retiro (Nordeste-Sudeste → Centro-Sul), Belém (Leste →
  Nordeste-Sudeste), Santana (Leste → Centro-Nordeste) e Vila Bela (Sudeste-Sul → Leste). O resultado de cada zona
  continua o da planilha; a nota da zona avisa e a lista fica em `data/sp-prefeito/conferencia.txt`.
- `public/geo/{ano}/cidade/3550308.json` passa a usar `base: 'propria'` (polígonos no próprio arquivo) também nos
  distritos; o resto do site não muda. O texto de "Ver por" diz que é a malha da época.
- Uso: `python3 scripts/sp-prefeito.py --svg ".../Acervo de Mapas - Governador/Resultado/PBR"`.

## Consequências
- Nenhum arquivo novo no Worker de dados (os 4 desenhos de cidade e os 8 resultados foram reescritos).
- Os ids dos distritos de 1953–1961 mudam (de `3550308-d-<código do IBGE>` para `3550308-d-<nome>`).
