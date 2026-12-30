# 0043 — Uruguai

## Contexto
Pedido: o mapa do Uruguai com todos os mapas possíveis, a partir dos dados abertos da Corte Electoral e da Wikipedia.

## Decisão
- País novo no explorador simples (como Chile e Peru): departamentos (n1) e **séries eleitorais** (n3).
- 2014, 2019 e 2024 (1º turno e balotaje): dados abertos da Corte Electoral por Comissão Receptora de Votos (CRV),
  somados na série de cada CRV (`scripts/uruguai/montar.py`). No 1º turno, votos do lema = folhas + voto só ao lema.
- Desenho: camada "Series Electorales" da Corte Electoral (IDE Uruguay, dez/2024). A camada junta séries contíguas num
  polígono; `scripts/uruguai/series.py` casa cada série com o polígono dela (pela CRV compartilhada ou pelo polígono de nome
  imediatamente anterior no departamento) e `scripts/uruguai/malha.mjs` dissolve os grupos e os departamentos.
- 1984, 1989, 1999, 2004 e 2009: tabelas por departamento da Wikipedia. Em 1999, 2004 e 2009 (1º turno) só há os três
  primeiros; o site mostra só eles, com aviso.

## Consequências
- Séries "?ZZ" (sem lugar fixo) ficam só no total do departamento: 1,3–1,5% dos votos.
- 1994 e eleições anteriores a 1984 não têm tabela de votos por departamento na Wikipedia.

## Atualização — Enciclopedia Electoral Uruguaya (acervo)
- Fonte nova: «Enciclopedia Electoral Uruguaya 1900-2010» (Instituto Factum), PDF do acervo (pasta Resultado). O PDF fica fora
  do git; `scripts/uruguai/enciclopedia.py` lê o texto dele (`pdftotext -layout`) e acha cada tabela pela data e pelo título.
- Eleições novas, por departamento e por lema: 1922, 1926, 1930, 1938, 1942, 1946, 1950, 1966, 1971 e 1994 (presidente) e
  1954, 1958 e 1962 (Consejo Nacional de Gobierno, o Executivo colegiado). 1926: a tabela por departamento é a do Consejo
  Nacional de Administración, com os mesmos totais por lema da presidencial.
- 1999 e 2004 (1º turno) passam a ter todos os lemas (antes só os três primeiros, da Wikipedia).
- Sem brancos/anulados nessas tabelas (ficam 0, sem dado). Onde os departamentos não somam o total impresso, o total do país é
  o da enciclopédia (o script lista cada diferença). 1999, Rivera, Partido Nacional: 24.418 (Wikipedia) no lugar de 20.425,
  que não fecha a coluna. 1954: a enciclopédia data a eleição de 24 e 26/11; a data usada é 28/11/1954 (domingo).
- 2009 (1º turno) continua da Wikipedia: a enciclopédia só traz as internas e o balotaje desse ano.
