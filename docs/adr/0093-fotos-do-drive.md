# 0093 — Fotos dos candidatos a partir da pasta do Google Drive

## Contexto
Com a pasta do computador (ADR 0092), cada pessoa precisava ter as fotos. O Matheus montou uma pasta no Google Drive do projeto, compartilhada por link, com uma foto por candidato e eleição («Lula 2022.png», em subpastas por cargo: «Presidente»).

## Decisão
- `scripts/fotos-drive.mjs` lista a pasta pela visualização incorporada (`embeddedfolderview`, sem chave de API), percorre as subpastas, baixa cada imagem, reduz para WebP de até 720 px de altura (mantém a transparência e a sombra) e grava em `public/fotos/<subpasta>/`, com o índice `public/fotos/fotos.json`. Se a listagem falhar, usa `data/fotos-drive.json` (lista atualizada pelo Claude com o conector do Drive).
- Arquivos sem ano no nome ficam de fora; fotos que saem do Drive são apagadas do site.
- O workflow «Fotos do Drive» roda todo dia e sob demanda, e só grava quando alguma foto muda.
- O gerador de slides carrega o acervo e põe a foto do ano da eleição (ou a mais recente antes dele) em cada candidato sem foto escolhida à mão. A pasta do computador, se escolhida, tem preferência.
- O quadro atrás da foto usa a cor lisa do partido: a sombra vem da própria foto.

## Consequências
As fotos passam a ser públicas no site (escolha do Matheus). 105 fotos ocupam ~5 MB no worker do site.

## Atualização (dezembro de 2026): subpastas de estado
Dentro da pasta do cargo, uma subpasta com o nome do estado («Governador - São Paulo», «São Paulo») marca a UF: o arquivo
vai para `public/fotos/<cargo>/<uf>/` e o índice ganha `uf`. No slide, a foto de um estado só entra no recorte desse
estado (e ganha das sem estado), para não trocar homônimos de estados diferentes. O workflow roda todo dia (09:17 UTC):
basta pôr as fotos no Drive.
