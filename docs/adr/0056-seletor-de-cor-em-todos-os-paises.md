# 0056 — Seletor de cor em todos os países

## Contexto
A troca de cor de um partido/candidato só existia no painel do Brasil. O pedido foi ter a mesma função em todos os países.

## Decisão
- O seletor saiu de `Painel.tsx` para `src/components/SeletorCor.tsx`, com dois hooks reaproveitáveis: `useCoresEscolhidas()` (escolhas guardadas em `localStorage` 'sigoli:cores', compartilhadas entre países) e `useTrocaDeCor()` (botão por linha + popover).
- `atribuirCores` agora devolve cópias das faixas registradas num `WeakMap`; `origemDaCor(f)` diz de qual sigla/ordem a cor veio, para o seletor saber o que trocar.
- Exploradores simples, Espanha, Argentina, EUA, México e Portugal usam os hooks; a cor escolhida vale no mapa, na lista e na exportação.

## Consequências
Uma cor escolhida para uma sigla vale em qualquer país onde a mesma sigla apareça; "Restaurar" volta ao padrão da planilha.
