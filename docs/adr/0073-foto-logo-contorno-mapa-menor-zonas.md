# 0073 — Foto ajustável, logo com contorno, mapa menor no slide e zonas antigas completas

## Contexto
No slide (ADR 0066–0072) a foto do candidato só cobria o quadro, a logo ia num círculo branco e o mapa do meio era um só.
Nos mapas por zona de anos antigos, cidades que votavam na zona de outra (Santana de Parnaíba em 1994, na zona 199 de
Barueri) ficavam sem desenho, apesar de terem resultado.

## Decisão
- Foto: arrasta-se direto na prévia e o zoom vem da roda do mouse ou de uma barra; «Tirar fundo» usa a segmentação de pessoa
  do MediaPipe (modelo selfie multiclasse), carregada só quando pedida, no navegador: a foto não sai do computador. A biblioteca e o WebAssembly
  ficam no próprio site (public/mediapipe/1.5.0, licença Apache 2.0), porque a política de segurança só aceita scripts
  do site; a política ganhou 'wasm-unsafe-eval' e o modelo vem de storage.googleapis.com (connect-src).
- Logo: no lugar do círculo, um contorno branco que segue a parte não transparente da logo. O importador tira o fundo branco
  de fora das logos sem transparência (preenchimento a partir dos cantos) e corta as margens vazias.
- Mapa menor: no menu «Baixar» do mapa, «Guardar como mapa menor» guarda o mapa da tela; o slide aberto depois (de outro
  nível, como locais de votação) mostra o mapa da tela em destaque e o guardado menor num canto escolhido, com tamanho
  ajustável.
- Zonas: as áreas das zonas seguem as divisas de hoje. No mapa de zonas do estado, a cidade com resultado por zona mas sem nenhuma zona desenhada entra com o contorno do município do ano e o id da zona dela (a de mais votos); e onde as zonas não cobrem a cidade da época (um pedaço que hoje é outro município), o contorno da cidade do ano vai por baixo, pintado como a zona principal dela («votou junto», id `{ibge}~f`, fora da contagem de vitórias).
