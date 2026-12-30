# 0126 — Israel (Knesset)

## Contexto
Pedido: resultados eleitorais de Israel, a partir da página de histórico da Comissão Central de Eleições
(gov.il/en/pages/election-committee-history), conferindo com outra fonte.

## Decisão
- País novo no explorador simples, cargo `knesset` (dados em /data/il/knesset/): 16ª a 25ª Knesset (2003–2022), as que têm
  resultado oficial por urna em data.gov.il (conjunto `votes-knesset` da Comissão). O container não alcança os sites
  israelenses: `scripts/israel/baixar.py` roda no GitHub Actions (`.github/workflows/il-fontes.yml`, ramo `il-fontes`) e baixa
  pela API `datastore_search` (o download direto dos arquivos é recusado a robôs), além dos anexos dos memorandos de resultados
  (gov.il) e dos limites do OpenStreetMap (Overpass).
- `scripts/israel/montar.py` soma as urnas por localidade e põe cada localidade no distrito (n1) e na autoridade local (n3:
  cidade, conselho local ou conselho regional) do dicionário oficial de localidades. Os envelopes duplos/externos (soldados,
  diplomatas…) não têm lugar: vão em `ext` (só no total do país). Localidades fora do dicionário atual (aldeias beduínas,
  assentamentos extintos) também só entram no total.
- Nomes das listas: anexo do memorando oficial de cada eleição (letras → nome), lido por OCR (`scripts/israel/listas.py`) e
  revisado nas páginas digitalizadas (`scripts/israel/listas-revisar.py` → `data/israel/listas.json`); as listas maiores
  ganham nome usual e cor fixa entre eleições. A soma nacional de cada letra nos dados é igual à do memorando (ex.: 25ª,
  válidos 4.764.742).
- Malha: limites do OpenStreetMap (distritos = admin_level 4; autoridades = 7/8), casados por nome com a lista oficial de
  autoridades. Nove autoridades não têm polígono no OSM (Modi'in Illit, Maghar, Jish, Daliyat al-Karmel, Kaokab Abu al-Hija,
  Kisra-Sumei, Sajur, Migdal Tefen, Sha'ar Shomron): sem área no mapa, mas no total do distrito.
- Sem voto em branco (`semBrancos`); a 17ª não traz o eleitorado por urna.

## Consequências
- Eleições anteriores a 2003 (só totais nacionais nos memorandos) e a 26ª (2026, ainda sem dados por urna em data.gov.il)
  ficam de fora por enquanto.
- O Ostrakon, pedido para conferência, não foi achado na busca; a conferência foi feita pelos totais do memorando oficial.
