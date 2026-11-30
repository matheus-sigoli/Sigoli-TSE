# ADR 0020 — Escolha da eleição: um botão e um painel por período

- Status: Aceita
- Data: 29/11/2026

## Contexto
Com 44 eleições no ar (de 1835 a 2026), a grade de anos na coluna de filtros virou uma lista gigante que empurrava o
resto dos filtros para baixo; no celular era uma faixa rolando de lado onde o ano escolhido sumia.

## Decisão
- A coluna mostra **um botão só** com o ano aberto e o período (ex.: "1978 · Ditadura Militar ▾").
- Ao clicar, abre um **painel** com os anos agrupados por período da história do Brasil (`ERAS` em
  `src/components/SeletorAno.tsx`): Nova República (1985–), Ditadura Militar (1964–1984), República Populista
  (1945–1963), República Velha (1889–1930) e Império (até 1888). Período sem eleição no ar não aparece.
- Cada ano é um link (a rota do ano, como antes); o painel fecha ao escolher, com Esc ou clicando fora.
- No celular o painel ocupa a largura da tela, logo abaixo do topo.

## Alternativas consideradas
- `<select>` nativo com grupos: mais simples, mas sem mostrar os anos de uma vez e sem o estilo do site.
- A mesma grade, só escondida atrás do botão: sem os períodos, achar 1955 ou 1902 continuava lento.
