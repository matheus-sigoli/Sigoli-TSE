# 0137 — Pesquisa do Matheus: vices e partidos

## Contexto
A planilha «Pesquisa Sigoli.TSE» (ADR 0136) voltou com os vices que faltavam (Governador 1982–2010, Presidente 1994 e
1998) e com os partidos de oito candidatos.

## Decisão
- `data/vices-manuais.csv` (ano, uf, cargo, candidato, partido, vice, partido_vice, fonte) e `scripts/vices-manuais.py`:
  aplicam o vice em todos os níveis do ano, só onde o candidato ainda não tem vice. 158 vices. Uma linha em que o vice
  era o próprio candidato (Gezilda Nazario, RJ 2002) ficou de fora.
- Partidos em `data/partidos-candidatos.csv` (pelo `scripts/partidos-candidatos.py`); Prudente de Moraes (1902), que
  tinha o próprio nome como partido, passa a «PR Federal».
- Exterior 1998: o repositório betafcc/Municipios-Brasileiros-TSE não tem as cidades do exterior (só municípios do
  Brasil); os códigos 29017, 29157 e 98108 seguem sem país.
