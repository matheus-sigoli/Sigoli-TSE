# 0092 — Pasta de fotos dos candidatos no slide

## Contexto
O Matheus vai montar uma pasta (no Google Drive) com uma foto por candidato e eleição, já com o fundo que ele quer, e
quer que o slide ponha a foto sozinho. Começa pelos presidentes do Brasil; depois, todas as eleições.

## Decisão
- Nomes: «{Nome do candidato} {ano}.{png|jpg|webp}» — «Lula 2022.png», «Lula 1989.jpg». Subpastas valem
  («Lula/Lula 2022.png»).
- No slide, «Usar uma pasta de fotos»: no Chrome/Edge, o seletor de pastas do navegador (a pasta fica lembrada no
  IndexedDB e o navegador pede licença de novo a cada visita); nos outros, um seletor de pasta comum. Com o «Google
  Drive para computador», a pasta do Drive é uma pasta do computador.
- Casamento (`src/lib/pastaFotos.ts`): o nome do arquivo tem de caber no nome do candidato (ou o contrário: «LULA» em
  «LUIZ INÁCIO LULA DA SILVA»), sem acentos; entre as do mesmo nome, a do ano da eleição, senão a mais recente antes
  dele, senão a mais próxima depois. Foto escolhida à mão não é trocada.
- Continua valendo o ADR 0073: as fotos não saem do computador nem são buscadas pelo site.
