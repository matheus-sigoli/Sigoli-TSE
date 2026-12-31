# 0140. Três modelos novos de slide majoritário

Data: 2026-12-31

## Contexto

O usuário desenhou três modelos de slide para eleições majoritárias (pasta «Apresentação»: «Modelo 2», «8» e «9») e
pediu que o gerador de slide os oferecesse, com as mesmas regras do modelo atual: selo de eleito/2º turno/fora, cores
dos partidos, logos, titular, mapa, vice e coligação.

## Decisão

No seletor «Modelo» do gerador, além de «dois em destaque» e do legislativo:
- **Faixa**: barra escura em cima (titular, ano/turno, local com bandeira), faixa do meio com a cor do 1º à esquerda e
  do 2º à direita, fotos retangulares nas pontas, mapa no meio; barra de baixo com até 4 concorrentes e brancos, nulos,
  abstenção e comparecimento (os totais do recorte, quando o arquivo tem).
- **Retrato**: as fotos dos dois primeiros ocupam as colunas laterais inteiras, na cor do partido e escurecendo para
  baixo; até 4 concorrentes num painel arredondado sob o mapa.
- **Cartaz**: título com o brasão/bandeira no meio (ano à esquerda, local à direita), titular no canto, fotos com
  cantos arredondados sobre um cartão na cor do partido, nome em duas linhas, % numa pílula na cor do partido; até
  3 concorrentes entre os dois; coligação de quem venceu no canto de baixo.

A geometria de cada modelo fica em `layout()` (fotos, pequenos, titular, mapa), usada para desenhar, arrastar as
fotos e levar o clique ao campo do candidato. A bandeira/brasão pode ser enviada em todos os modelos novos.
