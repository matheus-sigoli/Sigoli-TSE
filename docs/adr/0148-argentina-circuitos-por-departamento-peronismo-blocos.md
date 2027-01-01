# 0148 — Argentina: circuitos de um departamento e cor do peronismo; diagrama em blocos; Goiás 1947; Next 16.4.6

Data: 2027-01-01 · Status: aceita

- **Circuitos por departamento**: `scripts/argentina/circuitos-departamento.py` grava em cada desenho de circuito
  (`public/geo/ar/circ/*.json`) o departamento em que ele cai (ponto interno; 16 de 5.393 pela maior área em comum). Com
  departamentos marcados, o painel oferece «Ver estes departamentos por circuitos» (`?dc=ids`); dois cliques num
  departamento de uma província aberta fazem o mesmo. O painel soma o resultado oficial dos departamentos e a seleção
  de circuitos (Shift+clique) funciona como nos locais de votação do Brasil.
- O HTML «mapa_argentina_2003_2023 (1)» é o mesmo da ADR 0132: reimportado, não traz circuitos novos (as províncias que
  faltam em 2003–2015 só têm o total do departamento nele).
- **Peronismo**: a chapa do PJ (ou apoiada por ele) de cada eleição — Perón 1946/1951, Cámpora e Perón 1973, Luder 1983,
  Menem 1989/1995, Duhalde 1999, Cristina 2007/2011, Scioli 2015, Alberto Fernández 2019, Massa 2023, e nas PASO as
  listas da FPV, Frente de Todos e Unión por la Patria — com a cor do Scioli em 2015 (#50ade6). 2003 fica como estava.
- **Diagrama em blocos**: cada partido pode ir para o bloco de governo, independentes ou oposição; com os blocos ligados,
  um grupo por bloco (governo à esquerda, independentes no meio, oposição à direita), com a cor do partido mais votado
  do bloco, cinza para os independentes, ou o código hexadecimal escolhido. Cada linha aceita também o código da cor.
- **Goiás 1947**: votos por município para governador e senador de parte do estado (tabela de jornal do acervo), em
  degradê; Campinas somada a Goiânia; nomes da época ligados à malha de 1940 (Mataúna = Palmeiras, Suçuapara = Bela
  Vista, Tocantinópolis = Boa Vista). Os totais da tabela não batem com o oficial: a nota da fonte diz isso.
- **Auditoria dos locais**: a regra comparava os resultados de um código TSE com todos os locais da cidade IBGE — uma
  cidade com dois códigos (distrito emancipado depois) aparecia com quase todos os locais «sem resultado» (SP, RS, MA, PI
  e PB em 1994). Agora compara só com os locais do mesmo código. O que sobra em 2010 (CE, BA, MG) são seções agregadas
  a outro local pelo TSE, não erro de casamento.
- **Next.js 16.4.6** (corrige três avisos de segurança moderados da 16.4.3).
