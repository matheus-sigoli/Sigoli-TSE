# ADR 0024 — Contador de vitórias ("Vencedor em 38 municípios + Capital")

- Status: Aceita
- Data: 05/12/2026

## Contexto
O mapa mostra quem venceu cada município (ou zona, bairro, local de votação), mas não quantos cada um venceu.

## Decisão
- Cada linha da lista ganha "Vencedor em N {unidades}": municípios, zonas, bairros, locais de votação ou, no Brasil por
  estado, estados. No majoritário conta o candidato; no proporcional, o partido (aba Partidos).
- **Capital à parte** (só no nível dos municípios): no estado, "+ Capital" (a capital da época: Ouro Preto até 1897,
  Niterói no RJ até 1975, Petrópolis 1894–1903, Cidade de Goiás até 1937…; `src/lib/capitais.ts`); no Brasil, a capital
  do país ("+ Rio de Janeiro" até 1960, "+ Brasília" depois). O número não inclui a capital: 38 + Capital = 39.
  Só a capital: "Vencedor na Capital" (no Brasil, "Vencedor em Brasília").
- **Conta como o mapa pinta**: o município que votou junto com outro (mesma zona) conta com o resultado da sede; estado
  sem eleição (preto) fica fora; empate não conta para ninguém. Com região escolhida ou vários municípios selecionados,
  conta só os deles; com um só selecionado, não aparece. Eleição municipal no estado inteiro (cada cidade com a sua
  disputa) não tem contador.
- **Mapa parcial**: se alguma unidade do mapa não tem resultado, a contagem aparece normalmente e, acima da lista, um
  aviso: "Votação localizada parcial: X de Y municípios do mapa ainda sem resultado. A contagem de vitórias pode mudar
  com mais informações."
- Cálculo: `calcularVisao` dá o vencedor de cada unidade (`vencedores`); o Explorador cruza com a malha da tela.
