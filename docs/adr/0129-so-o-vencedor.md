# 0129 — Mapa «Só o vencedor» (cor cheia, sem degradê)

## Contexto
Nos mapas parciais (ADR 0121), parte dos municípios tem a porcentagem (degradê) e parte só o vencedor (cor-base). O Matheus
pediu uma opção para pintar o mapa inteiro só por quem venceu, com a cor padrão sem degradê, para juntar e deixar
uniformes os mapas com e sem a porcentagem (ex.: 1950).

## Decisão
- Caixa «Só o vencedor» nos filtros (`?cor=vencedor`, ao lado de «Mapa por eleitores»), em todos os mapas.
- `calcularVisao(..., { soVencedor })`: cada unidade com a cor-base (faixa 50) do vencedor, também nos arquivos de resumo e
  nos municípios só com a porcentagem ou a faixa; com foco num candidato, a cor dele onde venceu e cinza no resto.
- Somas, painel e contagem de vitórias não mudam: é só a pintura.
