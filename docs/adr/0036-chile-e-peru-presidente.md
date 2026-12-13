# 0036 — Chile e Peru: eleição presidencial por região/comuna e departamento/província/distrito

## Contexto
O Matheus pediu o Chile (SERVEL: elecciones.servel.cl, historial.servel.cl e a biblioteca de resultados históricos) e o
Peru (ONPE e Infogob/JNE), para presidente, "todos os mapas possíveis".

## Decisão
- **Um explorador para os dois** (`ExploradorSimples.tsx` + `src/lib/simples.ts`): país por nível 1 (região ou
  departamento), nível 2 opcional (províncias do Peru) e nível 3 (comunas ou distritos); o recorte vai em `?onde=slug`,
  o nível em `?nivel=`. Os níveis que uma eleição não tem somem (no Peru até 2016 só há departamentos). Percentuais sobre
  os votos válidos, como a SERVEL e a ONPE publicam. Configuração de cada país em `src/lib/chile.ts` e `src/lib/peru.ts`.
- **Chile** (`/chile/{eleicao}`, 1989–2025, 16 eleições com os 2º turnos):
  - 1989–2009: páginas estáticas do sitio histórico da SERVEL. Votos por candidato em `comunas/candidatos/total/{código}`,
    e válidos, nulos, brancos e inscritos em vcomuna/mcomuna por circunscrição.
  - 2013–2025: arquivos por mesa da SERVEL (recursos-powerbi.s3), folhas "por comuna", participação e exterior.
  - O fluxo `chile-fontes` (`scripts/chile/baixar.py`) baixa tudo num runner do GitHub e abre os .rar/.zip com 7z.
    `scripts/chile/montar.py` liga cada comuna ao CUT pelo nome.
  - A malha das comunas vem do geoBoundaries (BCN/OCHA) via `scripts/paises/malha-gb.mjs`. O CUT de cada polígono sai
    do nome ou do ponto interno numa malha de referência (chilemapas); o geoBoundaries chama Pozo Almonte de "Tocopilla".
  - Isla de Pascua e Juan Fernández ficam aproximadas do continente.
- **Peru** (`/peru/{eleicao}`, 1931–2026, 27 eleições):
  - Planilhas de resultados da Base de Datos do Infogob, baixadas pelo Matheus porque o download pede captcha:
    até 2016 por departamento, e em 2021 e 2026 também por província e distrito.
  - `scripts/peru/montar.py` liga os nomes ao ubigeo, com tolerância a grafias diferentes.
  - A malha são os 1.891 distritos do INEI 2025 publicados pelo PNUD num ArcGIS (fluxo `peru-fontes`, `scripts/peru/malha.mjs`).
  - Pasco antes de 1945 e Ucayali antes de 1985 aparecem com o resultado do departamento de origem (`alias`).
  - O Infogob só traz a organização política, então o nome do candidato vem de uma tabela no script, para os principais.

## Consequências
- Os totais conferem com os oficiais. Exemplos: Chile 2021-2v Boric 55,87%, 2025-2v Kast 58,17%; Peru 2021-2v Castillo
  50,13%, 2026-2v Fujimori 50,13%.
- Chile até 2009: comunas criadas depois (Alto Hospicio, Hualpén, Cholchol, Alto Biobío…) ficam sem dado nesses anos.
  1989 não tem inscritos por comuna.
- Peru 2006–2016 por distrito exigiria os resultados por mesa da ONPE (Datos Abiertos); fica para depois.
