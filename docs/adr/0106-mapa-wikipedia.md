# 0106 — Mapa para a Wikipédia

## Contexto
Os mapas das eleições estaduais na Wikipédia costumam mostrar o estado por município e, em quadros ao lado, as maiores
cidades com mais detalhe (bairros ou locais de votação). Montar isso à mão exigia abrir cada cidade, baixar e juntar.

## Decisão
No menu de baixar do mapa de um estado (visão por municípios, cargo majoritário) há «Mapa para a Wikipédia». Ele abre
uma janela que monta, no navegador, um SVG com:
- o mapa do estado como está na tela (mesmas cores);
- de 0 a 5 cidades (as maiores pelo eleitorado; dá para trocar), cada uma num quadro com o nome em cima, no detalhe mais
  fino com áreas desenhadas que o site tiver dela: locais de votação (áreas do Atlas), bairros, zonas eleitorais; sem
  nenhum, a cidade inteira na cor do município.
As cores das cidades saem de `calcularVisao` sobre o arquivo do nível, com a ordem de cores do arquivo do estado, para
cada candidato ter a mesma cor em todos os quadros. Estado largo: quadros numa faixa embaixo; estado alto: à direita.
Sai em SVG (para subir na Wikimedia Commons) ou PNG. Código: `src/lib/mapaWiki.ts` e `src/components/MapaWiki.tsx`.

## Consequências
Círculos (locais sem área) não entram nos quadros: a cidade passa ao nível seguinte. Os quadros não se sobrepõem ao mapa
do estado (diferente do exemplo feito à mão, que aproveita o canto vazio), para funcionar em qualquer formato de estado.
