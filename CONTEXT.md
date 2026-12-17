# Sigoli.TSE — Contexto e Glossário

Site de resultados eleitorais das Eleições Gerais 2026 (Brasil), mapeados por município,
com dados oficiais do TSE. Referência de produto: electomaps.com.br.

> Documento vivo: atualizado a cada decisão da entrevista de design.
> Decisões difíceis de reverter ficam em `docs/adr/`.

## Escopo atual (v1)
- Ano: **2026** (Eleições Gerais).
- Cargos: **Presidente, Governador, Senador, Deputado Federal, Deputado Estadual** (e Distrital no DF).
- Granularidade geográfica: **Brasil → UF → Município**, mais **Exterior por país** (Presidente).
- Dentro de uma UF, o mapa também mostra **zonas eleitorais** (áreas, ADR 0008). Dois cliques num município abrem a
  **visão da cidade**, por zona, bairro (ADR 0009) e local de votação (ADR 0011).
- Mapas desenhados em **SVG** (ADR 0010).
- Página inicial (`/`) explica a eleição, mostra o resultado de 2026 e lista os outros anos (em breve).
- Turnos: 1º e 2º (Presidente e Governador nas UFs que tiveram 2º turno).

### Fora da v1 (decidido em 31/10/2026)
- Comparação/swing com 2022 ou outros anos.
- Seções eleitorais individuais (abaixo do local de votação).
- Fotos de candidatos (o card usa iniciais na cor do partido). O autor do projeto aparece com foto na página inicial.
- Camadas demográficas do Censo.
- Simulador de 2º turno.

### Pendências abertas
- [x] Shapefiles em `shp/` conferidos: malha IBGE 2025 com `CD_MUN` (ADR 0002).
- [x] Paleta transcrita para `config/paleta-partidos.json` (ADR 0004).
- [x] Logo do pavão = Republicanos (10).
- [ ] Montar a tabela `data/exterior/cidades-pais.csv` (186 cidades → país) e revisar (ADR 0005).

## Decisões (ADRs)
| # | Decisão |
|---|---|
| 0001 | Coleta offline do TSE (script Node) e site estático |
| 0002 | Malha IBGE 2025 (SHP do projeto) → TopoJSON por UF |
| 0003 | Next.js (export estático) + TypeScript + MapLibre GL, deploy Vercel |
| 0004 | Paleta própria por partido, 10 faixas de intensidade, cor extra em caso de conflito |
| 0005 | Visão Brasil municipal para todos os cargos; exterior pintado por país |
| 0006 | Layout 3 colunas + gaveta no celular; painel por município; tema escuro/claro + daltônico |
| 0007 | Formato compacto dos dados (`public/data/2026/`) |
| 0008 | Zonas (áreas Voronoi) a partir dos dados abertos por seção |
| 0009 | Bairros: malha do IBGE (Censo 2022) e, sem ela, o bairro do cadastro do TSE |
| 0010 | Mapa em SVG, sem biblioteca de mapas |
| 0011 | Visão da cidade (duplo clique): zonas, bairros e locais de votação |
| 0012 | Áreas dos locais de votação do Atlas Eleitoral 2026 (sem círculos) |
| 0013 | Zonas do DF a partir do DF.svg do usuário; DF abre direto na visão da cidade |
| 0014 | Regras de cores pelos confrontos reais: só quem pinta o mapa, CIEDE2000, extra antes das reservas |
| 0015 | Outros anos: 2022 pelos dados abertos do TSE, rotas e arquivos por ano, áreas do Atlas reaproveitadas |
| 0016 | Locais sem coordenadas: ponto pelo cadastro de outros anos ou pelo centro do bairro/zona |
| 0017 | Deputados (federal e estadual) fora do site, para caber no armazenamento da Vercel |
| 0018 | Bairros fora; na cidade Zonas e Locais; estado sem contorno externo |
| 0019 | Bairros e deputados de volta; áreas dos locais repartidas nos outros anos |
| 0020 | Escolha da eleição: um botão e um painel com os anos por período |
| 0021 | Meso e microrregiões (IBGE 1989) no filtro de região, também nos anos antigos pela sede |
| 0022 | Doação por PIX: janela uma vez por visita, botão "Apoie o projeto", QR Code sem valor |
| 0023 | Avisos por município: resultado parcial, "só o distrito de…" (`notas` no arquivo do resultado) |
| 0024 | Contador de vitórias: "Vencedor em N municípios + Capital", aviso de mapa parcial |
| 0025 | Locais de votação do estado inteiro; zonas do estado presas a uma cidade (zonas-cidade) |
| 0026 | Exportar os resultados da tela (CSV) e planilha base de consulta por município |
| 0027 | Áreas dos locais: malha atualizada do app do Atlas (APK), casada com o cadastro de 2026 |
| 0028 | Distritos e subdistritos do IBGE como "bairros" nas cidades sem bairros do IBGE |
| 0029 | Formulário de melhorias (Google Forms) só na página inicial |
| 0030 | Cidades escolhidas juntas (`cids`) por bairros ou locais, e só os locais dos bairros escolhidos (`bai`) |
| 0031 | Outros países: Espanha (Congreso 1977–2026), abas por país na inicial e rotas `/espanha/...` |
| 0032 | Argentina: presidente, 2º turno e PASO (1922–2023) por departamento, rotas `/argentina/...` |
| 0033 | Estados Unidos: presidente 2008–2024 por estado, condado e distrito de votação, rota `/eua/{ano}` |
| 0034 | Portugal: presidenciais 1976–2026 e legislativas 1975–2025 por círculo, concelho e freguesia, rota `/portugal/{eleicao}` |
| 0035 | México: presidente 1994–2024 por estado, município e seção eleitoral, rota `/mexico/{ano}` |
| 0036 | Chile (1989–2025, região e comuna) e Peru (1931–2026, departamento; 2021/2026 província e distrito), presidente, rotas `/chile/{eleicao}` e `/peru/{eleicao}` |
| 0037 | Consulta do Brasil nos outros países (somar vários, `?so=` escolhidos num nível mais fino, busca); Tocantins 1988 (Governador) |
| 0038 | Argentina: Grande Buenos Aires por circuito eleitoral (oficial) e por radio censal (estimativa do 257arg), 2003–2023 |
| 0039 | EUA: presidente de 1824 a 2004 por estado e condado (Wikipedia); formato dos EUA generalizado para N candidatos |
| 0040 | Eleições antigas pela Wikipedia: Argentina 1916/1931/1951, México 1920–1988 e Espanha 1989/1993, só por província/estado |
| 0041 | Argentina por circuito eleitoral no país todo (2019 e 2023), uma província por vez: DINE por mesa + desenhos de 2021 do tartagalensis |
| 0042 | Espanha por seção censal (2011–2019): mesa do infoelectoral somada por seção, seccionado do INE, uma província por vez |
| 0043 | Uruguai: departamentos e séries eleitorais (Corte Electoral, 2014–2024) e departamentos pela Wikipedia (1984–2009) |
| 0044 | Simulador eleitoral (/simulador): eleição real ou do zero, ajustes por região, coligações e apuração animada |
| 0045 | Mapa por eleitores (?cor=eleitores): 7 faixas de roxo pelos quantis do eleitorado das unidades na tela |
| 0046 | França: presidenciais 2002–2022 por departamento e comuna (Ministère de l'Intérieur por bureau; comunas de 2024 + delegadas, malha por ano) |
| 0047 | Colômbia: presidenciais 1958–2022 por departamento e município (CEDAE/Registraduría; 2022 1ª volta mesa a mesa da MOE; malha DANE via COD-AB) |
| 0048 | Botão para esconder as divisas (linhas entre estados/regiões) e traço fino de 0,05 px nas divisões menores |
| 0049 | Chile 2025 por local de votação (mesas da SERVEL; locais posicionados pelas escolas do Mineduc) |
| 0050 | Bolívia, Paraguai e Costa Rica por departamento/província, das tabelas da Wikipedia (ramo wiki-fontes; malha ADM1 do geoBoundaries) |
| 0051 | Chile: distritos censais urbanos do Censo 2017 (INE) com a soma dos locais de votação, nível «Distritos» |

## Glossário

**Ciclo** — Agrupador do TSE para um ano eleitoral. 2026 = `ele2026`.

**Eleição (código TSE)** — Identificador de uma eleição dentro do ciclo. Em 2026:
| Código | Eleição | Turno | Cargos |
|---|---|---|---|
| 6257 | Federal | 1º | Presidente (cargo 1) |
| 6258 | Federal | 2º | Presidente (cargo 1) |
| 6259 | Estadual | 1º | Governador (3), Senador (5), Dep. Federal (6), Dep. Estadual (7), Dep. Distrital (8) |
| 6260 | Estadual | 2º | Governador (3) |

**Cargo** — Posto em disputa. Código TSE: 1 Presidente, 3 Governador, 5 Senador, 6 Dep. Federal,
7 Dep. Estadual, 8 Dep. Distrital. Tipo `1` = majoritário, tipo `2` = proporcional.

**Cargo majoritário** — Vence quem tem mais votos (Presidente, Governador, Senador). Pode ter 2º turno
(Presidente, Governador). No mapa: cor do candidato vencedor no município.

**Cargo proporcional** — Vagas distribuídas por quociente eleitoral entre partidos/federações
(Deputados). "Vencedor no município" é menos significativo; o mapa usa as leituras abaixo.

**Leitura do mapa** — O que a cor de cada município representa. Duas leituras:
- **Modo vencedor** — cor de quem teve mais votos no município. Majoritários: o candidato.
  Proporcionais: o **partido/federação** mais votado (votos nominais + de legenda somados).
- **Modo calor** — ativado ao selecionar um candidato ou partido no painel: escala de intensidade
  pelo % de votos válidos dele em cada município. Clicar de novo volta ao modo vencedor.

**Senado 2026 (2 vagas)** — Cada eleitor votou em 2 senadores; os 2 mais votados no estado são eleitos.
No mapa, cada município recebe a cor do **mais votado ali**; o painel destaca os 2 eleitos do estado.

**Turno** — 1º turno (04/10/2026) ou 2º turno (25/10/2026).

**Abrangência** — Recorte territorial de um resultado: `br` (nacional), `uf` (estado), `mu` (município).

**Município (código TSE)** — Código de 5 dígitos usado pelo TSE (ex.: São Paulo = `71072`).
Não é o código do IBGE.

**Município (código IBGE)** — Código de 7 dígitos usado na malha geográfica (ex.: São Paulo = `3550308`).
O arquivo de configuração de municípios do TSE (`mun-e006257-cm.json`) traz os dois códigos
(`cd` = TSE, `cdi` = IBGE), então o casamento dado↔mapa vem da fonte oficial.

**Exterior (`zz`)** — Abrangência do TSE para votos no exterior (só Presidente). Tem 186 cidades,
sem país nem coordenadas; o Sigoli.TSE mapeia cidade → país por tabela própria e pinta **países**.
Total da configuração de 2026: 5.757 "municípios" = 5.571 no Brasil + 186 cidades no exterior.

**Visão Brasil** — Mapa nacional com os municípios das 27 UFs; existe para todos os cargos.

**Malha** — Geometria dos limites municipais/estaduais (IBGE), usada para desenhar o mapa.

**Federação** — União de partidos que atua como um partido único por 4 anos (ex.: PT/PCdoB/PV).

**Coligação** — União de partidos só para a eleição majoritária.

**Região imediata / intermediária** — Agrupamentos de municípios do IBGE (colunas `CD_RGI` e `CD_RGINT`
da malha), usados como filtro de região.

**Mesorregião / microrregião** — Divisão regional do IBGE de 1989/1990 (substituída em 2017 pelas regiões
intermediárias e imediatas). A meso agrupa micros; a micro agrupa municípios. Também no filtro de região (ADR 0021).
Nos anos antigos, o município da época entra na região da sua sede.

**Contador de vitórias** — "Vencedor em N municípios + Capital" em cada linha da lista: unidades do mapa que o
concorrente venceu, com a capital da época à parte (no Brasil, a capital do país). Mapa com unidade sem resultado =
parcial, com aviso (ADR 0024).

**Aviso do município (nota)** — Texto do arquivo de resultado (`notas`) mostrado no painel ao abrir um município:
resultado parcial da fonte, ou só o voto de um distrito (ADR 0023).

**Período (era)** — Agrupamento dos anos no seletor de eleição (ADR 0020): Nova República (1985–), Ditadura Militar
(1964–1984), República Populista (1945–1963), República Velha (1889–1930) e Império (até 1888).

**Doação (PIX)** — Apoio voluntário ao projeto. A janela abre uma vez por visita (sessão do navegador) e pelo botão
"Apoie o projeto"; QR Code e "copia e cola" estáticos, sem valor (ADR 0022).

**Faixa de intensidade** — Um dos 10 tons (10%…100%) da cor do partido; o tom do município é a faixa
do % do vencedor. 50% = cor-base.

**Cor extra** — Segunda cor oficial de alguns partidos (tabela do usuário), usada só quando o adversário no mesmo
mapa tem cor parecida. Vem antes das reservas.

**Partido fixo** — PL, PT e MISSÃO: nunca trocam de cor quando pintam o mapa; no conflito, troca o outro (ADR 0014).

**Reserva** — Até 2 cores de cada partido (uma clara, uma escura, da mesma família), usadas depois da extra. Ficam em
`reservas` na paleta.

**Pintar o mapa** — Vencer ao menos uma área em algum nível (município, zona, bairro ou local de votação). Só quem
pinta disputa cor (`pintam` no arquivo do estado, ADR 0014).

**Confronto / conflito de cor** — Dois concorrentes que pintam o mesmo mapa com cores-base a menos de 17,3 de
distância (CIEDE2000), salvo pares compatíveis (PP × PL, PP × PSDB).

**Busca de local** — Na visão da cidade, campo que acha o local de votação pelo nome (ou pelo bairro) e abre o
nível Locais com ele selecionado.

**Nível do mapa** — No estado: **Municípios** (padrão) ou **Zonas** (`?nivel=zonas`). Na visão da cidade
(`?cid={IBGE}`): **Zonas**, **Bairros** ou **Locais** (`&nivel=zonas|bairros|locais`).

**Zona eleitoral** — Circunscrição do cartório eleitoral; numerada dentro de cada UF. Pode cobrir vários
municípios ou ser uma parte de um município grande. O TSE não publica o contorno: o Sigoli.TSE desenha
a área a partir dos locais de votação (ADR 0008).

**Área do local** — Região atendida por um local de votação, do Atlas Eleitoral 2026 (@mroctoz). Uma área pode
reunir locais que o Atlas não desenhou (ADR 0012).

**Local de votação** — Escola ou prédio onde ficam as seções. Tem coordenadas, bairro e eleitorado no cadastro
do TSE. Id no projeto: `{município TSE}-{zona}-{número do local}`.

**Bairro** — Agrupamento de locais de votação dentro de uma cidade. Origem **IBGE** (polígono do Censo 2022,
quando a cidade tem bairros oficiais) ou **TSE** (nome de bairro do cadastro do local, sem área: aparece como círculo).

**Outros anos** — Eleições gerais anteriores (2022, 2018, 2014, 2010) com a mesma estrutura de mapa.
A lista fica em `src/lib/anos.ts`; um ano entra no ar com dados em `public/data/{ano}/` e `public/geo/{ano}/`
(workflow "Dados de outro ano") e `disponivel: true`. 2022 no ar desde 02/11/2026 (ADR 0015).

**Seletor de ano** — No topo dos filtros do mapa: troca o ano mantendo cargo, lugar, turno e nível.

**Votos anulados** — Votos dados a candidato com registro indeferido (destinação "Anulado sub judice" etc.).
Não entram nos válidos e o candidato não vence município.

**Vice / suplentes** — Vice de Presidente e Governador; 1º e 2º suplentes de Senador. Aparecem no card.

**Votos válidos** — Votos nominais + de legenda; excluem brancos e nulos. Percentuais oficiais
de candidatos são sobre válidos.

## Fonte de dados (fatos verificados em 31/10/2026)
- Base: `https://resultados.tse.jus.br/oficial/ele2026/`
- Config de eleições: `/oficial/comum/config/ele-c.json`
- Config de municípios: `/{eleicao}/config/mun-e{eleicao6}-cm.json`
- Resultado por UF: `/{eleicao}/dados/{uf}/{uf}-c{cargo4}-e{eleicao6}-u.json`
- Resultado por município: `/{eleicao}/dados/{uf}/{uf}{mun5}-c{cargo4}-e{eleicao6}-u.json`
- O TSE **não libera CORS**: o navegador de outro site não consegue ler esses arquivos diretamente.
