# 0100 — Guanabara e Prefeito do Rio por zona eleitoral, e malhas de zonas da época (SVG) para Rio e São Paulo

## Contexto
O Matheus pediu, no padrão da ADR 0099 (Prefeito de São Paulo), o Governador da Guanabara e o Prefeito do Rio de Janeiro
por zona eleitoral, a partir da planilha "Rio de Janeiro - Municipal + Guanabara - Governo" do acervo (Google Sheets
`1UDuFPEt7Vmlqyx3I4P6Du2Pp-4nBX8M2ZDpMdABqkXo`, créditos: Politicando o Brasil), e deixou as malhas das zonas da época
feitas pelo autor da planilha (SVG, `Acervo de Mapas - Governador/Resultado/PBR/`): "Malha Guanabara (1960 E 1962)",
"Malha RJ (1965)", "Malha RJ (1985 E 1988)", "Malha RJ (1992)" e "Malha SP (1985 a 1992)". Pediu também trocar as zonas
de São Paulo de 1985–1992 (desenhadas até aqui com as áreas de 1994) pela malha de SP.

O que cada aba traz:

| Aba | Cargo | Por zona | Total |
|---|---|---|---|
| 1962 | Vice-Governador da Guanabara | 15 zonas, votos dos 3 candidatos, sem brancos/nulos ("Total (Parcial)") | final do TSE |
| 1965 | Governador da Guanabara | 25 zonas completas | total |
| 1985 | Prefeito do Rio | 26 zonas completas (1–25 e 117) | total |
| 1988 | Prefeito do Rio | 26 zonas, só os 5 primeiros, resultado tabelado parcial | final do TRE |
| 1992 1T / 2T | Prefeito do Rio | 26 zonas; no 1º turno as zonas 14, 16 e 25 só têm votantes e % | total |
| 1996 1T / 2T | Prefeito do Rio | 96 zonas, só % dos principais (votos em 3 zonas do 1º turno) | total |

Não há aba de 1960 (a malha de 1960 e 1962 serviu para 1962). O site não tinha eleição municipal antes de 2000 a não ser
São Paulo (ADR 0099), então 1985, 1988 e 1992 não tinham o Rio do TSE e 1996 não existia; a Guanabara só aparecia como
um estado no mapa do Brasil (total, sem página).

## Decisão
- **Várias cidades por ano** (`src/lib/anos.ts`): `cidadeMunicipal` passa a ser uma lista de `CidadeHistorica`
  (`{ uf, ibge, niveis, cargos? }`); `cidadesHistoricas(ano, cargo?)` e `cidadeHistorica(ano, cargo?, abr?)` (a do estado da
  página). 1985, 1988 e 1992 têm São Paulo e o Rio; 1996 é ano novo só com o Rio (sem níveis: só o total da cidade no
  mapa do estado, como São Paulo em 1965).
- **Guanabara**: `cargos` permite uma cidade histórica de cargo não municipal: `{ uf: 'gb', ibge: '3304557', niveis:
  ['zonas'], cargos: ['governador'] }` em 1965 e `['vice-governador']` em 1962. `gb` vira uma UF extinta
  (`UFS_EXTINTAS` em `lib/dominio.ts`: nome, `abrangenciaValida`), com página só nesses anos e cargos
  (`/1965/gb/governador`, `/1962/gb/vice-governador`), que abre direto nas zonas; aparece no "Onde" desses anos. A malha
  é a do RJ (`buscarMalha('gb')` → `rj`) e o resultado vem do arquivo da cidade (`/data/{ano}/{cargo}/1/cidade/3304557.json`,
  como na municipal: `urlResultadoNivel` e o Explorador usam o arquivo da cidade também para a cidade histórica). O
  arquivo da cidade guarda a UF da página em `uf` (`gb`), que `chavesDaAbrangencia` passa a aceitar fora da municipal.
  O total do estado (`gb.json`, Wikipedia/CPDOC) fica como estava: os números são os mesmos da planilha (o CPDOC grafa
  "Lupo Coelho"; a planilha, "Lopo Coelho").
- **Desenho das zonas a partir dos SVG** (`scripts/malha_svg.py`): os caminhos do SVG viram polígonos (M/L/H/V/C/S/Q/Z),
  o desenho do município inteiro é casado com o contorno do município da malha do site (IBGE) por uma **transformação
  afim** (6 parâmetros: começa pela caixa, y invertido, e é refinada por Nelder-Mead maximizando a sobreposição/IoU); cada
  polígono é recortado pelo contorno real e as frestas (traços entre as zonas, ilhas fora do desenho) vão para a zona
  mais próxima (células de Voronoi dos pontos das bordas). Simplificação de ~15 m; TopoJSON quantizado.
  - Rio: os quatro SVG são o mesmo desenho (mesmo viewBox e contorno, diferença simétrica zero), então um ajuste só (feito
    no de 1985) vale para todos. IoU 0,747 pela caixa → **0,968** ajustado; 1,1% da área do município (frestas e ilhas
    como Paquetá, que o desenho não tem) repartida pelas zonas vizinhas. O número da zona vem do id (`zona-014`,
    `zona-0117` → 117; o `<desc>` tem os bairros). Todas as zonas das abas têm desenho e vice-versa.
  - São Paulo: o SVG é vetorizado de uma imagem, sem ids nem textos. IoU **0,945** (0,943 pela caixa); 5,2% de frestas
    (os traços brancos entre as zonas). O número de cada polígono vem da zona de 1994 de mesma numeração (35 zonas; 371 a
    376 ainda não existiam), numa atribuição um a um que maximiza a sobreposição (húngaro). Conferido com as sedes:
    33 das 35 zonas contêm o distrito que dá nome a ela; as outras duas (3, Santa Ifigênia; 259, Saúde) têm a sede na
    divisa com a vizinha. Algumas zonas da época eram bem maiores que a de mesmo número em 1994 (280, Capela do
    Socorro, era todo o extremo sul, depois dividido em 371–373).
  - O arquivo de descrição das áreas (`/geo/{ano}/cidade/{ibge}.json`, ADR 0099) ganha a base `propria`, com os
    polígonos no próprio arquivo (`topo`); `scripts/sp-prefeito.py --svg <pasta>` grava as zonas de 1985–1992 assim
    (os distritos de 1985 continuam casados com os do IBGE).
- **Dados** (`scripts/rj-guanabara.py --svg <pasta>`, abas em `data/rj-guanabara/*.json`, conferência em
  `data/rj-guanabara/conferencia.txt`), como na ADR 0099: zonas `3304557-{n}`, `nomes`, `notas`, `malha`, `aviso` quando a
  soma das zonas não fecha com o total final. Nada calculado a partir de porcentagens:
  - 1962: zonas sem brancos e nulos (o eleitorado da zona vai na nota, sem abstenção calculada).
  - 1988: por zona só os 5 primeiros (os demais com 0 na zona, dito na nota; eleitorado na nota).
  - 1992, 1º turno: zonas 14, 16 e 25 sem votos ficam sem cor (só entram no total).
  - 1996: só o total da cidade, nos dois turnos.
  - 1985: a 19ª coluna de votos se chama "Chagas", nome que não está na lista de candidaturas da aba (que traz ainda
    Francisco Paiva Ribeiro, PRP, e Clemir Rocha, PDC, que renunciou, sem coluna). Fica "Chagas", sem partido, com a nota.
- **Créditos**: "Politicando o Brasil" na fonte de todos esses anos e no rodapé da malha (Guanabara, Rio e as zonas de São
  Paulo de 1985–1992).
- 2º turno do Prefeito do Rio em 1992 e 1996 em `SEGUNDO_TURNO_PREFEITO`.
- `lib/dados.ts`: 1996 saiu da lista de anos municipais com Worker próprio (não há `sigoli-tse-municipal-1996`); os
  arquivos de 1996 ficam no Worker de dados.

## Consequências
- 15 arquivos novos em `public/` (6 de resultado por zona, 5 descrições de áreas com os polígonos, 2 do total de 1996,
  `data/1996/municipios.json` e `geo/1996/malhas.json`); o Worker de dados fica com ~19.700 arquivos (limite de 20 mil).
  São Paulo 1985–1992 só reescreve 7 arquivos que já existiam.
- Somas: 1962, 1965, 1985 e o 2º turno de 1992 fecham (1962 com o "Total (Parcial)"; com o final do TSE a diferença é a
  votação que a fonte por zona não tem). 1988 fecha com o "Total (Parcial)"; 1992 1º turno: a diferença de votantes para
  o total é exatamente a das zonas 14, 16 e 25. Em 1996 a soma dos candidatos fecha com os úteis e úteis + brancos + nulos
  com os votantes.
- Os limites são os do desenho do autor ajustados ao contorno do IBGE de hoje: bons para o mapa, não para medir áreas.
- Para refazer: `python3 scripts/rj-guanabara.py --svg ".../Resultado/PBR"` e
  `python3 scripts/sp-prefeito.py --svg ".../Resultado/PBR"`.
