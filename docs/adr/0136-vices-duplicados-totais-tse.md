# 0136 — Vices e suplentes certos, candidatos repetidos e totais do TSE (correções do analista externo)

## Contexto
A primeira análise do agente analista externo (ADR 0135) achou: vices e suplentes substituídos que continuavam na lista
(Haddad 2018 com dois vices, Padre Kelmon vice dele mesmo), vices faltando de 1994 a 2010, o mesmo candidato duas vezes
em 1998 (votos contados em dobro no Senado e nos Deputados), 1902 com Rodrigues Alves e Justo Chermont repetidos,
locais cinza no DF em 1998, totais de Governador 1990 da Wikipedia e textos do seletor de 1986 e 1990 desatualizados.

## Decisão
- `scripts/vices-tse.mjs` (no GitHub Actions, workflow `vices-tse.yml`, ramo `vices-fontes`): do cadastro de candidatos
  do TSE, um vice/suplente por tipo e chapa — o de candidatura válida (sem renúncia, substituição, cancelamento…), em
  empate o registro mais recente; nunca o próprio titular. Até 2000 o número do vice não é o do titular: a chapa sai da
  coligação (código, composição, nome ou partido). `scripts/vices-aplicar.py` aplica em todos os arquivos do ano
  (chapa = UE + cargo + número; Prefeito pelo SQ ou pelo «UE-SQ» de 2004 e 2008). Os scripts `ano-tse.mjs` e
  `municipal-tse.mjs` passam a escolher do mesmo jeito.
- `scripts/corrigir-duplicados.py`: tira o candidato repetido (mesmo número e nome, votos iguais em todas as unidades) de
  todos os níveis do ano; `ano-tse.mjs` também tira na geração. 1998: 317 repetidos em 127 arquivos; 1902: os dois
  pares juntados (as planilhas de origem tinham o nome como partido).
- DF 1998: saem da malha de locais os 64 pontos do cadastro de 2002 sem voto em 1998.
- `scripts/oficial-tse-uf.py`: os totais de Governador e Senador de 1990 que vinham da Wikipedia passam a ser os do TSE
  (dados abertos por UF): eleitorado, comparecimento, brancos e nulos; RN 2º turno tinha votos diferentes.
- Textos do seletor de 1986 e 1990 refeitos a partir do que os arquivos têm.
- O que precisa de pesquisa à mão vai numa planilha para o Matheus («Pesquisa Sigoli.TSE.xlsx»), no formato da
  «Associação dos partidos».
