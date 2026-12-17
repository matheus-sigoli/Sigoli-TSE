# 0050 — Bolívia, Paraguai e Costa Rica pela Wikipedia (nível 1)

## Contexto
Os portais oficiais de Bolívia (cómputo do OEP), Costa Rica (TSE) e Equador (CNE) não respondem aos robôs do site
(CAPTCHA, bloqueio ou falta de resposta). O Matheus pediu para seguir com esses países mesmo que só por município ou
estado, usando a Wikipedia. Os artigos em espanhol trazem tabelas por departamento/província com os votos de cada
candidato, citando o órgão eleitoral.

## Decisão
- `scripts/paises/wiki-baixar.sh` (workflow «Fontes Wikipedia», ramo `wiki-fontes`) baixa o wikitexto e o HTML dos
  artigos; `scripts/paises/wiki_simples.py` lê as tabelas (HTML pelo pandas, com as células numéricas marcadas para não
  virarem decimal; wikitexto por `wiki_tabelas.py` quando a tabela do HTML vem deslocada por rowspan) e grava o formato
  do explorador simples só com o nível 1 (n3 vazio). Malha: ADM1 do geoBoundaries (ramo `geo-fontes`).
- Bolívia: 2005, 2009, 2014, 2020, 2025 (1º e 2º turnos); 2019 (anulada) fica de fora. Paraguai: 2023. Costa Rica:
  1986 a 2018 (2º turno em 2002, 2014 e 2018); para 1986–2006 o nome e a sigla saem do rótulo da tabela e dos links do
  próprio artigo. 2022 e 2026 só têm porcentagens (por província e cantão) na Wikipedia.
- Paraguai antes de 2023, Bolívia antes de 2005 e França antes de 2002: os artigos não têm tabela de votos por
  departamento (só a França de 1965, com os departamentos anteriores à reforma de 1968, sem malha correspondente).
- Totais conferidos com os oficiais (ex.: Costa Rica 2014 Solís 30,64%; Bolívia 2005 Morales 53,74%, sem exterior).
- Equador: a Wikipedia só tem o total nacional; espera os arquivos do CNE.

## Consequências
- Quando os arquivos oficiais por município/distrito chegarem (o Matheus pode baixá-los), os mesmos países ganham o nível 3.
