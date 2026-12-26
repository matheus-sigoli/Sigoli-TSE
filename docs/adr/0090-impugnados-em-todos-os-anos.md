# 0090 — Candidatos impugnados em todos os anos e níveis

## Contexto
Depois do ADR 0088 (2026, só estado e município), o Matheus pediu os impugnados em todas as eleições e níveis. Ex.:
Piracicaba 2020, 2º turno: só aparecia Luciano Almeida, porque a retotalização tirou do arquivo do TSE os votos de
Barjas Negri, que tinha ido ao 2º turno.

## Decisão
- `municipal-tse.mjs`: a cidade em que faltam votos (comparecimento > válidos + brancos + nulos) é recontada inteira
  pelo voto por seção; quem estava na urna e saiu da totalização volta com `anulado` (os anulados são o grupo de
  candidatos cuja soma explica a diferença, como já era para as cidades sem nenhum voto no munzona).
- `ano-tse.mjs` (eleições gerais): quem está no cadastro com situação de totalização no turno e falta na votação por
  candidato, ou ficou com 0 votos e `anulado`, é contado na votação por seção da UF.
- Como a base (o arquivo da UF) passa a ter o candidato, `zonas-locais.mjs` o leva às zonas, bairros e locais.
- Site: «Contar os candidatos impugnados» também no Prefeito (arquivo da UF, proporcional: os votos entram nos válidos
  da cidade e no partido) e na visão da cidade.
- Os dados de cada ano são refeitos pelos workflows «Dados de outro ano» / «Dados de eleição municipal» / «Dados de
  zonas e locais», cada um no seu ramo, e entram por PR.
