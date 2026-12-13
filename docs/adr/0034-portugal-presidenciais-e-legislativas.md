# 0034 — Portugal: presidenciais e legislativas por círculo, concelho e freguesia

## Contexto
O Matheus pediu os resultados de Portugal para Presidente e para as legislativas, em todos os anos possíveis, com a
Secretaria-Geral do MAI (sg.mai.gov.pt, Resultados eleitorais) e o eleicoes.mai.gov.pt como referência.

## Decisão
- **Eleições**: presidenciais de 1976 a 2026 (2ª volta em 1986 e 2026) e legislativas de 1975 (Constituinte) a 2025.
- **Rotas**: `/portugal/{eleicao}` (`presidenciais-2026`, `presidenciais-2026-2v`, `legislativas-2025`…); o recorte vai
  em parâmetros (`?circulo=11`, `?nivel=circulos|concelhos|freguesias`, `?sel=`, `?foco=`, `?fv=1`), pelo limite de
  arquivos do Worker.
- **Fontes** (`.github/workflows/portugal-fontes.yml` + `scripts/portugal/fontes.txt`): as planilhas da SGMAI (uma por
  eleição, com totais por círculo, concelho e freguesia) e os GeoPackages da CAOP (DGT) 2024 e 2024.1 são baixados num
  runner do GitHub e gravados no ramo `portugal-fontes` (arquivos grandes partidos em pedaços).
- **Leitura** (`scripts/portugal/ler.py`): três formatos de planilha (por sigla em 1975–1999, colunas a partir de 2002 e
  nas presidenciais); códigos DDCCFF normalizados; nível pelo código ou pelo nome da folha.
- **Montagem** (`scripts/portugal/montar.py`): partidos da mesma coligação somados pela família (PPD/PSD.CDS-PP e
  PPD/PSD.CDS-PP.PPM como AD; PCP/APU/CDU; PàF em 2015). Freguesias da época ligadas às da CAOP pelo código (com nome
  compatível), pelos nomes das uniões de freguesias de 2013, por prefixo e por semelhança; concelhos criados depois
  (Odivelas, Trofa, Vizela, Amadora) nos de origem; círculos antigos dos Açores e da Madeira (19–22) nos atuais.
  Mandatos por círculo da própria planilha; a emigração (Europa e Fora da Europa) entra no total do país e não no mapa.
- **Malha** (`scripts/portugal/caop.py` + `malha.mjs`): CAOP convertida de PT-TM06 e PTRA08 (UTM 25/26/28N) para
  lon/lat; Madeira e Açores aproximados do continente só no desenho. `/geo/pt/{caop}/portugal.json` (freguesias,
  concelhos e círculos, detalhe médio) e `/geo/pt/{caop}/{círculo}.json` (detalhe fino). As eleições de 2026 usam a
  CAOP 2024.1, com as freguesias desagregadas em 2025.
- **Explorador** (`ExploradorPortugal.tsx`): presidenciais/legislativas, ano e volta; país por círculo, concelho ou
  freguesia; círculo por concelho ou freguesia; barra de deputados nas legislativas; % sobre os votantes, como nos
  resultados oficiais.

## Consequências
- Antes de 2013 algumas freguesias antigas não têm par seguro na divisão atual (as divididas entre várias novas, como
  Bicos ou Buraca): menos de 1% dos votos na maioria dos anos (cerca de 2% em 1975, 1976 e 1986). Esses votos contam no
  concelho e no círculo, e a freguesia atual pode mostrar resultado parcial (nota no painel).
- Os totais, as percentagens e os deputados batem com os oficiais (ex.: 2025 AD 91, PS 58, Chega 60).
