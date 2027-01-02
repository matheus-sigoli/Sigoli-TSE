# 0150 — Presidente indireto da ditadura por estado; Espírito Santo sem Trindade e Martim Vaz

## Contexto
O usuário liberou o YouTube para ler os dois vídeos de Nathan Fabrício («Como os estados votaram para presidente na
Ditadura Militar», partes 1 e 2), que mostram, estado por estado, o voto de cada bancada no Congresso (1964, 1966) e
no Colégio Eleitoral (1974, 1978, 1985). Também pediu para tirar do mapa a ilha de Trindade (parte de Vitória), que
encolhia o Espírito Santo.

## Decisão
- `data/ditadura-colegio.csv`: os números lidos quadro a quadro dos vídeos (Presidente 1964, 1966, 1974, 1978, 1985;
  Vice 1964 nos dois escrutínios). As somas batem com o total de cada vídeo, salvo 1974 (Geisel +3: o vídeo repete
  os números de MA/PI e CE/PE) e o Maranhão no 2º escrutínio do Vice de 1964 (o vídeo pinta MA e PI com um painel
  só; o MA é o total menos os outros estados). 1969 (Médici) não está nos vídeos.
- `scripts/ditadura-colegio.py` grava `br.json` e `estados.json` como a República Velha. `soEstadosCargos` (anos.ts)
  deixa só esses cargos por estado num ano que tem outros por município; as abas de cargo e a troca de ano levam ao
  Brasil. Malhas de estados da época: 1964 (a de 1962, com a Guanabara e os territórios) e 1985 (a de 1982).
- O Vice de 1964 ganha o 2º escrutínio (`turno` 2, rótulo «escrutínio» antes de 1989).
- `scripts/sem-trindade.py`: tira de todas as malhas os polígonos a leste de 34° O entre 17° e 23° S (Trindade e
  Martim Vaz) e refaz a `bbox`.
