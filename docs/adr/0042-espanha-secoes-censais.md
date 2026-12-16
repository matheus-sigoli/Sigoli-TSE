# 0042 — Espanha por seção censal

## Contexto
O pedido foi ver todos os países "por seção", como os locais de votação no Brasil. Na Espanha, o Ministerio del
Interior publica o resultado do Congreso **mesa por mesa** (processo `02AAAAMM_MESA`, ficheiros 09 e 10), e cada mesa
pertence a uma **seção censal** do INE, cujo contorno o INE publica todo ano (seccionado em 1º de janeiro).

## Decisão
- Novo nível **Seções** no explorador da Espanha, uma província por vez; escolhendo um município em "Onde", o mapa
  mostra só as seções dele.
- Eleições: 2011, 2015, 2016 e as duas de 2019 (mesa do acervo JaimeObregon/infoelectoral; seccionado do ano).
- `scripts/espanha/secoes.py` soma as mesas por seção (CUSEC) com os mesmos índices de partido do arquivo do Congreso;
  `scripts/espanha/secoes-malha.mjs` converte o seccionado (ETRS89 UTM 30N → graus, série de Krüger) e grava uma topologia
  por província, com as divisas entre municípios (0,8 px) tiradas da própria topologia; as seções, 0,1 px.

## Consequências
- O voto do exterior (CERA) não tem seção: fica só no total da província.
- Seções sem desenho no seccionado do ano: no máximo 0,08% dos votos (2011).
- 2023 e 2026: o ficheiro por mesa do infoelectoral não pôde ser baixado daqui (403); 1982–2008 têm mesa no acervo,
  mas o seccionado de antes de 2011 só existe pela API do INE e fica para depois.

## Atualização (dez/2026)
- O país inteiro também por seção (um arquivo nacional por ano, com detalhe menor e as Canárias deslocadas), e várias
  províncias juntas.
- 2000 e 2004: mesa do acervo, sobre o seccionado do censo de 2001 (WFS do INE). Ficam fora do mapa 0,25% (2000) e
  1,84% (2004) dos votos, de seções criadas depois de 2001.
- 2008: o WFS do INE devolve 502 para o seccionado de 2008, então essa eleição ainda não tem seções.
