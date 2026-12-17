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
  por província, com as divisas entre municípios (0,8 px) tiradas da própria topologia; as seções, 0,05 px (antes 0,1 px).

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

## Atualização: 1982–2023 com os ficheiros por mesa
- Os ficheiros `02AAAAMM_MESA.zip` de 1982 a 2023 (baixados pelo Matheus do infoelectoral) trazem também os totais por
  município e província (ficheiros 05–08): 1989 e 1993, que só tinham a província pela Wikipedia, passam a ter município;
  2023 passa a vir do escrutínio definitivo (antes, da página do 29-N).
- Até 1993 a seção vem com 4 dígitos ("0048" = seção 048); depois, 3 dígitos e a subseção ("001A").
- Desenho de cada eleição e quanto dos votos cai numa seção desenhada:
  1982 → seccionado de 2001 (86,7%), 1986 (89,3%), 1989 (95,4%), 1993 (97,5%), 1996 (98,4%) → 2001;
  2008 → 2011 (98,0%); 2023 → 2023 (99,9%). O resto fica só nos totais.
