# 0044 — Suposição eleitoral (simulador)

## Contexto
Pedido: um "simulador eleitoral" no site para definir candidatos, coligações e regiões e ver uma apuração "em tempo
real". A pessoa escolheu ter os dois pontos de partida: uma eleição real e um cenário do zero.

## Decisão
- Página `/simulador` (`src/components/Simulador.tsx`, motor em `src/lib/simulador.ts`), toda no navegador.
- Eleição real: os votos de Presidente por município do ano escolhido (arquivo nacional do ano, 1º ou 2º turno).
- Do zero: até 12 candidatos com % nacional. Os votos se espalham pelo eleitorado real de 2022, com uma variação
  sorteada por município (semente fixa, mais forte nas cidades pequenas). Comparecimento e brancos + nulos se ajustam.
- Ajustes: pontos percentuais para um candidato no Brasil, numa grande região ou num estado. Coligações e desistências:
  quem sai passa uma parte dos votos a quem apoia, e o resto vai para os demais na proporção.
- A apuração sorteia o momento em que cada município fecha; as cidades grandes tendem a fechar mais tarde. O mapa pinta
  cada município conforme fecha, e o placar soma o que já foi apurado. O resultado diz se o vencedor está eleito ou se
  há 2º turno.
- O cenário cabe na URL (`#c=`, JSON em base64), para ser compartilhado.

## Consequências
- Só o Brasil (Presidente) por enquanto. O motor não depende do país, e os outros países podem entrar depois com os
  mesmos arquivos do site.

## Atualização: Supositório eleitoral
- Nome na tela: "Supositório eleitoral" (a rota continua `/simulador`).
- Na eleição real dá para **incluir candidatos à mão**: um político real (sugestões tiradas dos candidatos a Presidente,
  Governador e Senador dos arquivos do site, `public/data/politicos.json`, `scripts/politicos.py`) ou um nome próprio,
  com o % no país e, se quiser, um % por estado. Os votos dele saem dos demais candidatos na proporção que já tinham.

## Atualização: "do zero" e apuração
- **Do zero** pode ser o país inteiro (Presidente) ou um estado (Governador): o mapa e o eleitorado passam a ser só os do estado.
- Partido do candidato: a lista dos partidos do site (sigla, número e a cor da paleta), atuais e extintos, ou um nome próprio.
- Votação: comparecimento e brancos e nulos com número e deslizante, e a conta ao lado (eleitorado, quem vota, válidos e
  os votos aproximados de cada candidato). Se os % não somam 100, o botão "Ajustar para 100%" reparte na proporção.
- Apuração: cada município tem o momento em que a primeira urna chega e o da última. As cidades pequenas aparecem de uma
  vez num momento sorteado (mais no começo); as grandes começam cedo e vão até o fim. O placar mostra o % das seções
  apuradas (pelo eleitorado), como no TSE.

## Atualização: Suposição eleitoral, geografia e outros países (ADR 0062)
- Nome na tela volta a ser "Suposição eleitoral" (a rota continua `/simulador`).
- Todos os países do site, além do Brasil, com os dois pontos de partida e as mesmas ferramentas; ver ADR 0062.
