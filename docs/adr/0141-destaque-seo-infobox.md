# 0141. Slide «destaque», recomendações do analista e infobox no mapa da Wikipédia

Data: 2026-12-31

## Contexto

O usuário dispensou o modelo «retrato» (ADR 0140), mandou a versão nova do modelo 9 e pediu: o nome mais conhecido do
candidato maior; aplicar as recomendações do analista externo que não dependem de comprar dados; e uma infobox nos
mapas por local de votação e no mapa para a Wikipédia, com o mapa da Wikipédia também por local de votação.

## Decisão

- **Slide**: sai o «retrato». O «cartaz» vira o modelo «destaque»: fotos de cantos redondos, nome em duas linhas com o
  mais conhecido (o nome de urna) maior — em cima quando é o começo do nome completo («Fernando Henrique» Cardoso),
  embaixo quando é sobrenome («Jair Messias» / «Bolsonaro»; `dividirNome`) —, % numa pílula na cor do partido,
  brancos/nulos/abstenção/comparecimento sob o ano, até 2 concorrentes no meio. Os campos do candidato deixam corrigir
  as duas partes e a posição.
- **Nome completo**: `scripts/vices-tse.mjs` grava também `nomes` (nome completo do cadastro do TSE por chapa) e
  `scripts/vices-aplicar.py` põe `nc` nos candidatos (1994 em diante) quando difere do nome de urna.
- **Suplementares**: `vices-tse.mjs --suplementar` lê só as eleições suplementares (`{ano}-suplementar.json`) e o
  `vices-aplicar.py` corrige os vices/suplentes dos arquivos `*-suplementar` (MT 2020, AM 2017, TO 2018, RR 2026).
- **Titulares** (ADR 0139): nome repetido no fim sai; nome que é partido ou longo demais é descartado; o motivo da
  saída acha o eleito pelo nome de urna («GAROTINHO», «ZÉ MARANHÃO», «VILMA») no mesmo estado; senador que saiu para
  tomar posse como governador ou vice-presidente ganha essa nota; o partido vem da chapa ou dos nossos dados (o nome da
  época) antes do da lista. Correções manuais: SC 1960, CE 1994, PB 2010, MG 1986, PE 2014 e os senadores RJ 2002,
  ES/BA/MG 2006 (`substitui` no CSV troca só uma vaga).
- **SEO**: `sitemap.xml` e `robots.txt` (estáticos), endereço canônico na Cloudflare (`SITE_URL` em
  `src/lib/paginas.ts`), descrição de cada página pelo que o arquivo tem (por estado, total do estado, mapa parcial,
  zona eleitoral) e a fonte; imagem de compartilhamento única (`og.jpg`; uma por eleição passaria do limite de
  arquivos do Worker).
- **Limite de arquivos**: `scripts/limite-arquivos.mjs` no fim de cada build da Cloudflare avisa a partir de 18 mil e
  para o build a partir de 19.500.
- **Cache**: dados dos Workers municipais (anos fechados) com 1 h + `stale-while-revalidate` de 7 dias; o de dados
  (com 2026) 5 min + 1 dia.
- **Acessibilidade**: um resumo em texto (para leitores de tela) de quem venceu onde, junto do mapa.
- **Mapa para a Wikipédia por local de votação**: abre também na vista «Locais» do estado; as cidades em detalhe vêm do
  arquivo por município. **Infobox**: quadro na imagem com cada candidato, as cores de cada faixa e quantos
  municípios/locais venceu nela (opcional) e o código `{{Info/Eleição …}}` (formato da predefinição municipal:
  Candidato1, Partido1_cor, votos1…) com titular, eleito, eleição anterior e seguinte, data, mapa e legenda.
- Fica para depois: «votou no local X (seção agregada)», que precisa da ligação seção → local principal nos dados.
