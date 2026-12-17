# 0048 — Divisas opcionais e traço fino de 0,05 px

## Contexto
Nos mapas com áreas pequenas (seções da Espanha, circuitos da Argentina, locais de votação, freguesias), as divisas de
0,8 px (entre estados, províncias, departamentos) e as bordas de 0,1 px entre as áreas tiravam legibilidade.

## Decisão
- As bordas das divisões menores passam a 0,05 px (`TRACO_FINO`, em `src/lib/cores.ts`); as maiores continuam 0,8 px.
- Botão novo no canto do mapa (junto do zoom) para esconder ou mostrar as divisas (a camada de linhas por cima das áreas),
  em todos os países. A escolha fica guardada no navegador (localStorage, com try/catch) e vale também para o SVG/PNG baixado.

## Consequências
- O botão só aparece quando o mapa tem divisas desenhadas.
