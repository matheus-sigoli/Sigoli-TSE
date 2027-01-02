# 0153 — Abstenções só no candidato único, totais da Wikipedia nos mapas parciais, bairros completos e «Buscar foto»

## Contexto
O usuário pediu: nas eleições indiretas da ditadura, contar como eleição normal, com as abstenções como «candidato»
só onde houve candidato único (1966; 1969 quando entrar); não chamar de «mapa parcial» o mapa com degradê incompleto
(já há o aviso de votação localizada parcial); Paulo Fleury (Senador GO 1947); nos mapas como Alagoas 1960, o total
do estado da Wikipedia; completar a malha de bairros do IBGE (Florianópolis); um botão para buscar a foto do
candidato (Wikipédia, Câmara, Google).

## Decisão
- `ditadura-colegio.py`: `UNICO` só tem 1966 (1964 Presidente e Vice voltam a ser eleições comuns).
- `Visao.parciais.comDegrade`: com municípios com votos, some o aviso «Mapa parcial» (fica o da votação localizada
  parcial); a página do ano também não diz «mapa parcial».
- `scripts/wiki/oficial-governador.py --totais`: quando o total do arquivo é só a soma do mapa e a Wikipedia diverge
  (>0,5%, e não só um dígito), o total do estado passa a ser o da Wikipedia, com nota na fonte (AL 1947/1960/1965,
  RS 1947, SE 1962, RN 1965, MA 1990 1º e 2º turnos, PI 1990 2º turno). O mapa por município não muda.
- `data/correcoes-candidatos.csv`: «Paulo Freyre da Silva e Souza» → «Paulo Fleury».
- `scripts/bairros-completos/`: o resto de cada cidade (fora dos bairros do IBGE) é repartido por Voronoi entre os
  bairros do IBGE (pontos da divisa) e os bairros do cadastro do TSE sem área (todos os anos); estes ganham área
  (`x: 2`) e deixam de ser círculos. A legenda da malha avisa que os limites fora do IBGE são aproximados. Fonte
  oficial completa para Florianópolis: Decreto municipal 29.142/2025 (56 bairros, Geoportal da PMF) — não acessível
  daqui.
- Slide: «Buscar foto» (Wikipédia e dados abertos da Câmara, no navegador de quem clica; Google Imagens em outra aba).
  CSP libera pt.wikipedia.org, upload.wikimedia.org, dadosabertos.camara.leg.br e www.camara.leg.br.
