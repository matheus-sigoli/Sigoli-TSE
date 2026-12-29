# 0119 — A cidade do Rio fora do estado do Rio antes da fusão (1975)

## Contexto
Até 1959 a cidade do Rio era o Distrito Federal e, de 1960 a 1974, o estado da Guanabara; só a partir de 1975 (eleições
de 1978) ela faz parte do estado do Rio. Os mapas do RJ desses anos desenhavam a cidade (cinza) e, no Presidente de
1950, 1955 e 1960, os arquivos do RJ contavam a cidade no total do estado.

## Decisão
- Malha: antes de 1975 o RJ sai sem a cidade do Rio; o DF até 1959 e a Guanabara são só a cidade (`buscarMalha`).
- Dados: `scripts/separar-rio.py` tira a cidade dos rj.json de antes de 1975 (o total do estado perde os votos dela) e a
  põe no df.json (até 1959) ou gb.json (1960–1974). O DF até 1959 e a Guanabara abrem na cidade do Rio (com as zonas,
  onde houver); as páginas da Guanabara existem em todo cargo que tem o gb.json.
- Presidente de 1950, 1955 e 1960 (o br.json é só o resumo): a página do estado usa o arquivo do estado; sem ele, o
  nacional. Antes, ela mostrava o painel do Brasil.
