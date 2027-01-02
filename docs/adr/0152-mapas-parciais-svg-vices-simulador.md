# 0152 — Mapas parciais pelos SVGs, vices das chapas, diagrama móvel e simulador por estado, local e prefeito

## Contexto
O usuário analisou os mapas parciais (vencedor por município) da pasta «Acervo de Mapas» e pediu: usar os SVGs mais
legíveis para refinar os mapas, principalmente da República Velha e de 1945 (Santos, e não Santo André, foi do PCB);
se o degradê do site discordar, vale o degradê. Também pediu os vices das chapas da República Velha e da ditadura
(na ditadura o vice é do mesmo partido), os titulares, o diagrama do slide editável em tamanho e posição, e, na
Suposição, o Brasil por estado, os locais de votação de 2026 e a simulação para prefeito.

## Decisão
- `scripts/mapas-parciais/svg-sobreposicao.py`: encaixa o SVG na malha do ano (contorno do país por ICP afim e depois
  polinomial; `POR_UF=1` ajusta por estado; uma malha de registro opcional quando o SVG foi desenhado em outra malha)
  e dá a cada município a cor que cobre ≥40% da área.
- `scripts/mapas-parciais/aplicar-cores.py`: cor → candidato por ano; só preenche municípios sem votos ou troca o
  vencedor de um parcial (`q:'v'`) quando diverge; municípios com votos (degradê) não mudam. Troca manual em 1945:
  a mancha do PCB no litoral é Santos (3548500). A fonte cita o acervo.
- `scripts/vices-chapas.py`: vice de cada chapa (1894–1930 e 1966–1985) em todos os arquivos de Presidente do ano;
  `ditadura-colegio.py` usa o mesmo dicionário. `titulares.json` de 1964–1985 ganhou o Presidente em exercício.
- Slide: o hemiciclo pode ser arrastado, ter o tamanho mudado (roda ou controle) e voltar ao lugar.
- Suposição (Brasil): «Estados» soma os municípios por estado (inclinação média pesada pelos válidos, malha de
  estados do ano); «Locais» usa os locais de votação de 2026 de uma cidade, com a inclinação do 2º turno de
  Presidente 2026 por local; cargo Prefeito (2000–2024) por zona ou por local da cidade, com a inclinação de 2022
  por zona ou de 2026 por local. A cidade padrão é a capital do estado.
