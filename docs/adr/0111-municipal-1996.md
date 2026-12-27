# 0111 — Eleições municipais de 1996

O TSE publica Prefeito e Vereador de 1996 por município e zona (votacao_candidato_munzona_1996), mas não o voto por
seção nem o cadastro dos locais. Por isso 1996 fica só por município (`semZonas`, `semLocais`), gerado pelo
`dados-municipal.yml` (o passo de zonas e locais é pulado em 1996; `municipal-tse.mjs` segue sem o voto por seção).

O arquivo do TSE traz cerca de 60 cidades só com os totais (entre elas São Paulo e o Rio de Janeiro no 1º turno) e não
traz o 2º turno. Os dois vêm do DataCross (@datacross_br, @mroctoz):
- `scripts/datacross-1996-completar.py`: os votos dos candidatos dessas cidades, pelo número do candidato, conferidos
  com os votos válidos do TSE;
- `scripts/datacross-1996-segundo-turno.py`: o 2º turno das 31 cidades, com os candidatos do 1º turno.
A eleição só do Rio de Janeiro (ADR 0100) passa a ser uma das cidades do ano.
