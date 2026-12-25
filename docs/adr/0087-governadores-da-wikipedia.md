# 0087 — Governadores que faltavam, pela Wikipedia

## Contexto
Nos anos antigos do Brasil (1947–1990), o Governador só tinha os estados do acervo por município («por enquanto ...»).
O Matheus pediu para completar com os resultados da Wikipedia (candidatos, votos, coligações e vices) e, onde já há
resultado, preencher o que faltar.

## Decisão
- `scripts/wiki/governadores.py` lê as páginas «Eleições estaduais em {Estado} em {ano}» (HTML do Parsoid, ramo
  `wiki-fontes`) e grava `data/wiki/governador.json` (governador e vice eleito à parte, por turno).
- `scripts/wiki/oficial-governador.py`: estado sem arquivo do cargo vira linhas em `data/oficial/{ano}.csv` (o
  `oficial.py` cria o arquivo da UF só com o total); com `--completar`, candidatos do site sem vice ou coligação ganham
  os da Wikipedia.
- Estado só com o total: o mapa do estado e o do Brasil (por município) pintam o estado inteiro com o vencedor
  (`Visao.corEstado`; `resumo-br.mjs` põe os municípios da malha do ano com o vencedor do estado); o painel avisa.
- 1990: RO e RR entram no 2º turno.
- Ordem: governadores.py → oficial-governador.py → oficial.py → resumo-br.mjs → estados.py → juntos.py → pintam.mjs →
  oficial-governador.py --completar.

## Limites
- Só os estados com página «em {Estado}» foram baixados (AL, GO, MG, MS, MT, PE, RO, RR, SC, SE e SP). Os de «no/na»
  (Bahia, Ceará, Paraná, Rio de Janeiro...) ficaram para um segundo download (`wiki-paginas.txt` com esses títulos).
- A Wikipedia não traz brancos, nulos nem eleitorado nessas tabelas: o total é o dos votos válidos.
