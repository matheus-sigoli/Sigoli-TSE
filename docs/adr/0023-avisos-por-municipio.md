# ADR 0023 — Avisos por município (resultado parcial, só um distrito)

- Status: Aceita
- Data: 04/12/2026

## Contexto
A planilha de São Paulo de 1947 (jornais O Estado de S. Paulo e Jornal de Notícias) traz, para cada município, se o
resultado é final ou parcial, e dá alguns distritos à parte (Osasco, Caucaia, Soturna…). Sem aviso, o mapa pinta um
município parcial como se fosse completo, e a capital, que não está na planilha, com os votos só de Osasco.

## Decisão
- O arquivo do resultado ganha `notas: {município: texto}`, mostrado no painel ao abrir o município, abaixo da fonte.
- Origem: `data/tre/{ano}/{uf}.notas.csv` (`ibge;nota`), lido pelo `scripts/tre.py`. O extrator escreve ali o
  "Resultado parcial (Jornal de Notícias, 23/01/1947)." de cada linha "Parcial" da planilha.
- Distritos: o extrator marca a nota com `§distrito:Nome da época§`. O `scripts/dobrar-malha.py`, ao somar o distrito
  no município da época, avisa "Só o distrito de Osasco: o resto do município não está na fonte." quando o município
  não tinha voto próprio; a marca nunca chega ao site.
- Municípios da época sem voto na planilha ficam sem dado (cinza). O total do estado continua o oficial.

## Alternativas consideradas
- Deixar os parciais de fora: perderia o voto de 11 municípios.
- Juntar os municípios sem voto ao vizinho: pintaria a capital e Santos com o voto de outro lugar.
