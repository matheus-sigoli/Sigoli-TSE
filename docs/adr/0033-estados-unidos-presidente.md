# 0033 — Estados Unidos: eleição presidencial por estado, condado e distrito de votação (2008–2024)

## Contexto
Depois da Espanha e da Argentina, o Matheus pediu a seção dos Estados Unidos para presidente, com base no arquivo do
UF Election Lab (VEST), no Dave's Redistricting (DRA) e no repositório dra2020/vtd_data (2020_VTD).

## Decisão
- **Rotas**: `/eua/{ano}` (2008, 2012, 2016, 2020, 2024); o recorte vai em parâmetros (`?estado=pa`,
  `?nivel=condados|distritos`, `?sel=`, `?foco=0|1`, `?fv=1`), pelo limite de 20 mil arquivos do Worker (ver #37).
- **Dados** (`scripts/eua/montar.mjs`): os CSVs `Election_Data_{UF}` do dra2020/vtd_data (última versão) trazem, por
  distrito de votação do censo de 2020 (VTD; grupos de quarteirões em CA, HI, OR e WV), o total e os votos democratas e
  republicanos de presidente. São os dados do VEST (Universidade da Flórida, CC BY 4.0) redistribuídos pelo DRA para os
  distritos de 2020 — antes de 2020, o número por distrito é estimativa; o condado e o estado são a soma.
  Condado = os 5 primeiros dígitos do GEOID do distrito.
- **Lacunas**: onde o DRA não tem o ano (2008/2012 em alguns estados, Distrito de Colúmbia fora de 2016/2020) ou tem
  coluna vazia (Kansas 2024 sem os votos republicanos), os condados vêm de tonmcg/US_County_Level_Election_Results_08-24
  (sem distritos). Alasca 2012 só tem o total oficial do estado.
- **Delegados**: tabelas de 2000, 2010 e 2020; o vencedor do estado leva todos, menos Maine e Nebraska, que dividem por
  distrito congressional (as divisões de 2008–2024 estão no script). Em 2016 o painel mostra os delegados conquistados
  (306 × 232) e uma nota com a votação do colégio (304 × 227).
- **Malha**: os GeoJSON dos distritos do DRA (versão v07; a v08 do repositório só traz o grafo de vizinhança). Um arquivo
  por estado (`/geo/us/{UF}.json`, distritos e condados em lon/lat) e um do país (`/geo/us/eua.json`, condados e
  estados) em Albers, com Alasca e Havaí deslocados — gravado como "lon/lat" que a Mercator do site devolve em Albers.
- **Explorador** (`ExploradorEUA.tsx`): país por estado ou condado; estado por condado ou distrito de votação;
  delegados com a marca de 270; foco no candidato com "Degradê do %" e "Só onde venceu"; % sobre o total de votos.

## Consequências
- Só democrata, republicano e "outros" (o DRA não separa os demais candidatos).
- Os totais nacionais ficam a até ~1% dos oficiais (redistribuição do DRA e fontes de imprensa nas lacunas).
