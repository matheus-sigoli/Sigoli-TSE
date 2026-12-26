# República Velha (Ryden_BR): checagem e divergências

Gerado com `scripts/extrair/ryden-republica-velha.py` (por município) e `scripts/extrair/ryden-estaduais.py --oficial` (totais dos
estados); ver ADR 0097. Os números entram como estão nas planilhas compiladas por Ryden_BR: nada foi corrigido sem fonte, salvo o
erro de digitação do site em 1906 (abaixo).

## Por município: soma das linhas × total

«Total:» = a linha de total da própria aba; «planilha estadual» = o total do estado em «Eleições estaduais conhecidas Republica
Velha». Linha sem município casado fica só no total do estado (o mapa não a mostra). Detalhe por município em
`data/tre/{ano}/{uf}-ryden.notas.csv`; nomes antigos e os não casados em `data/tre/{ano}/{uf}-ryden.nomes-antigos.csv`.

| Ano | UF | Cargo | Municípios | Checagem |
|---|---|---|---|---|
| 1892 | SP | Governador | 131 | soma das linhas = "Total:" da planilha; 729 votos em linhas sem município casado (ficam só no total); soma das linhas ≠ total do estado na planilha estadual (1892): Bernardino de Campos 31260 × 31128 |
| 1897 | RJ | Governador | 47 | soma das linhas = "Total:" da planilha; 846 votos em linhas sem município casado (ficam só no total); soma das linhas ≠ total do estado na planilha estadual (11/07/1897): Alberto Torres 27880 × 28108, João Batista Laper 5155 × 5086 |
| 1897 | RJ | Vice | 47 | soma das linhas = "Total:" da planilha; 2658 votos em linhas sem município casado (ficam só no total); soma das linhas ≠ total do estado na planilha estadual (11/07/1897): Francisco Souza Mota 27802 × 27708, Pedro Augusto Tavares Jr. 27845 × 27688, Silvio do Santos Paiva 27678 × 27582, João Ferreira Goulart 4780 × 4882, Leopoldo Teixeira Leite 4773 × 4661, Barão de Ipiabas 4191 × 4516 |
| 1898 | MG | Governador | 77 | soma das linhas = "Total:" da planilha; 108 votos em linhas sem município casado (ficam só no total); soma das linhas ≠ total do estado na planilha estadual (07/03/1898): Francisco Silviano Brandão 81990 × 112746, Outros 188 × 12; só no total: Feliciano de Oliveira Pena, Nogueira Jr., Francisco Salles, Epimondas Ottoni, Guilherme Tolentino, Antônio Olinto dos Santos Pires, João Pinheiro Silva, Pedro Matta Machado, Henrique Augusto Oliveira Dinis, J. da Costa Junqueira |
| 1898 | MG | Vice | 75 | soma das linhas = "Total:" da planilha; 108 votos em linhas sem município casado (ficam só no total); soma das linhas ≠ total do estado na planilha estadual (07/03/1898): Joaquim Costa Sena 81965 × 112210, Outros 552 × 9; só no total: Antônio Z. A. da Silva, Nogueira Jr., Fernando Lobo Leite Pereira, Francisco Alvaro B. Paiva, José Mariano, Henrique Augusto Oliveira Dinis, Guilherme Tolentino, Manuel Fulgencio Alves Pereira, Teodomiro Alves Pereira, Francisco Salles, Joaquim D. Leite de Castro, Sabino Barroso Jr. |
| 1898 | SP | Governador | 145 | soma das linhas = "Total:" da planilha; 582 votos em linhas sem município casado (ficam só no total); soma das linhas ≠ total do estado na planilha estadual (06/10/1898 (suplementar)): Fernando Prestes 41037 × 40206, Outros 87 × 8; só no total: Tomas Alves, Francisco Glicério |
| 1902 | MG | Governador | 73 | soma das linhas = "Total:" da planilha; 581 votos em linhas sem município casado (ficam só no total); soma das linhas ≠ total do estado na planilha estadual (07/03/1902): Francisco Salles 92054 × 161106 |
| 1902 | MG | Vice | 73 | soma das linhas = "Total:" da planilha; 581 votos em linhas sem município casado (ficam só no total); soma das linhas ≠ total do estado na planilha estadual (07/03/1902): Pacifico Gonçalves Mascarenhas 91500 × 160298 |
| 1902 | PE | Presidente | 58 | soma dos municípios ≠ "Total" da planilha: Rodrigues Alves 38056 × 38142, Prudente de Moraes 52 × 63 |
| 1902 | PE | Vice-Presidente | 27 | soma dos municípios = linha "Total" da planilha |
| 1902 | SP | Governador | 149 | soma das linhas = "Total:" da planilha; 89 votos em linhas sem município casado (ficam só no total) |
| 1904 | SP | Governador | 163 | soma das linhas = "Total:" da planilha; 217 votos em linhas sem município casado (ficam só no total); soma das linhas ≠ total do estado na planilha estadual (15/02/1904): Jorge Tibiriça 49689 × 49985, Outros 6 × 4; só no total: Antônio Mercado |
| 1904 | SP | Vice | 163 | soma das linhas = "Total:" da planilha; 217 votos em linhas sem município casado (ficam só no total); soma das linhas ≠ total do estado na planilha estadual (15/02/1904): João Batista Melo 49772 × 49934, Outros 9 × 7; só no total: Alfredo Guedes, Arnolfo A. de Azevedo |
| 1906 | AL | Senador | 35 | soma das linhas = "Total:" da planilha; soma das linhas = total do estado na planilha estadual |
| 1908 | SP | Governador | 166 | soma das linhas = "Total:" da planilha; 1176 votos em linhas sem município casado (ficam só no total); soma das linhas ≠ total do estado na planilha estadual (01/03/1908): Manuel Albuquerque Lins 64627 × 64624, Outros 107 × 5; só no total: Campops Sales, Carlos Botelho, Cincinato Braga, Vicente Guilherme |
| 1908 | SP | Vice | 166 | soma das linhas = "Total:" da planilha; 1177 votos em linhas sem município casado (ficam só no total); soma das linhas ≠ total do estado na planilha estadual (01/03/1908): Fernando Prestes 64657 × 64653, Outros 79 × 7; só no total: José Rebouças, Antônio de Morais Barros, Virgilio Rodrigues Alves, Diniz Junqueira, Mario Tavares |
| 1910 | MG | Governador | 131 | soma das linhas = "Total:" da planilha; 837 votos em linhas sem município casado (ficam só no total); soma das linhas ≠ total do estado na planilha estadual (07/03/1910): Julio Bueno Brandão 99445 × 99604, Manoel Thomas de Carvalho Britto 16369 × 16174 |
| 1910 | MG | Vice | 131 | soma das linhas = "Total:" da planilha; 837 votos em linhas sem município casado (ficam só no total); soma das linhas ≠ total do estado na planilha estadual (07/03/1910): Antonio Martins Ferreira da Silva 100216 × 100474, Joaquim Furtado Menezes 14337 × 14127 |
| 1910 | RJ | Governador | 46 | soma das linhas = "Total:" da planilha; soma das linhas = total do estado na planilha estadual |
| 1910 | RJ | Vice | 46 | soma das linhas = "Total:" da planilha; soma das linhas = total do estado na planilha estadual |
| 1912 | PI | Governador | 35 | soma das linhas = "Total:" da planilha; soma das linhas ≠ total do estado na planilha estadual (07/04/1912): Odylo Costa 75 × 76; só no total: Areia Leão |
| 1912 | PI | Vice | 35 | soma das linhas = "Total:" da planilha; soma das linhas ≠ total do estado na planilha estadual (07/04/1912): ; só no total: Costa Araujo, Fernando Marques |
| 1912 | SP | Governador | 171 | soma das linhas = "Total:" da planilha; 422 votos em linhas sem município casado (ficam só no total); soma das linhas ≠ total do estado na planilha estadual (01/03/1912): Rodrigues Alves 92972 × 93994, Rodolfo Miranda 1849 × 1845, Outros 128 × 6; só no total: Pe. Fuastino Consoni, Carlos Guimarães, Nicolau Soares Couto, Fernando Prestes, Alfredo Elis, Olavo Egidio, Rui Barbosa |
| 1912 | SP | Vice | 171 | soma das linhas = "Total:" da planilha; 424 votos em linhas sem município casado (ficam só no total); soma das linhas ≠ total do estado na planilha estadual (01/03/1912): Carlos Guimarães 92069 × 93825, Bento Bicudo 1739 × 1716, Outros 39 × 10; só no total: José Luiz Flaquer |
| 1915 | CE | Senador | 18 | soma das linhas = "Total:" da planilha; soma das linhas ≠ total do estado na planilha estadual (30/10/1915): Francisco Sá 4110 × 4140, Thomaz Cavalcanti 2452 × 2432 |
| 1915 | PE | Senador | 27 | soma das linhas = "Total:" da planilha; soma das linhas ≠ total do estado na planilha estadual (30/01/1915): Rosa e Silva 6881 × 6941 |
| 1916 | PI | Governador | 31 | soma das linhas = "Total:" da planilha; soma das linhas ≠ total do estado na planilha estadual (07/04/1916): Euripides de Aguiar 9799 × 10412, Antônio Costa 7755 × 8478 |
| 1916 | SP | Governador | 176 | soma das linhas = "Total:" da planilha; 1489 votos em linhas sem município casado (ficam só no total); soma das linhas ≠ total do estado na planilha estadual (01/03/1916): Altino Arantes 117982 × 118244, Outros 120 × 8; só no total: Antônio Prado, Elias da Rocha Barros, Washington Luis, Carlos Guimarães, Julio de Mesquita, Cincinato Braga, Antônio Candido Rodrigues |
| 1916 | SP | Vice | 176 | soma das linhas = "Total:" da planilha; 1489 votos em linhas sem município casado (ficam só no total); soma das linhas ≠ total do estado na planilha estadual (01/03/1916): Antônio Candido Rodrigues 117032 × 117192, Carlos de Campos 1002 × 1012, Outros 108 × 7; só no total: Lacerda Franco, Antônio Padua Salles, Cesário Bastos, Altino Arantes, João Pedro Veiga de Miranda |
| 1918 | AL | Governador | 35 | soma das linhas = "Total:" da planilha; soma das linhas ≠ total do estado na planilha estadual (12/03/1918): José Fernandes Barros Lima 8317 × 7616 |
| 1918 | AL | Vice | 35 | soma das linhas = "Total:" da planilha; soma das linhas ≠ total do estado na planilha estadual (12/03/1918): José Paulino de Albuquerque 8308 × 7615, Antônio de Melo Machado 6754 × 4316 |
| 1920 | SP | Governador | 5 | soma das linhas = "Total:" da planilha; 121 votos em linhas sem município casado (ficam só no total); soma das linhas ≠ total do estado na planilha estadual (01/03/1920): Washington Luis 1831 × 80123 |
| 1920 | SP | Vice | 5 | soma das linhas = "Total:" da planilha; 121 votos em linhas sem município casado (ficam só no total); soma das linhas ≠ total do estado na planilha estadual (01/03/1920): Virgilio Rodrigues Alves 1596 × 79030 |
| 1921 | AL | Governador | 35 | soma das linhas = "Total:" da planilha; soma das linhas = total do estado na planilha estadual |
| 1921 | AL | Vice | 35 | soma das linhas = "Total:" da planilha; soma das linhas = total do estado na planilha estadual |
| 1922 | MG | Governador | 175 | soma das linhas = "Total:" da planilha; 2676 votos em linhas sem município casado (ficam só no total); soma das linhas ≠ total do estado na planilha estadual (07/03/1922): Raul Soares Moura 176097 × 175180, Francisco Antonio de Salles 13614 × 13293; só no total: Afrânio de Melo Franco |
| 1922 | MG | Vice | 175 | soma das linhas = "Total:" da planilha; 2673 votos em linhas sem município casado (ficam só no total); soma das linhas ≠ total do estado na planilha estadual (07/03/1922): Olegario Dias Maciel 175499 × 174463, Américo Ferreira Lopes 14129 × 13679; só no total: Affonso Pena Jr. |
| 1922 | RS | Governador | 71 | soma das linhas ≠ "Total:" da planilha: Outros 13 × 9; soma das linhas ≠ total do estado na planilha estadual (25/11/1922): Assis Brasil 32222 × 32216, Outros 13 × 9 |
| 1928 | ES | Governador | 31 | soma das linhas = "Total:" da planilha; soma das linhas = total do estado na planilha estadual |
| 1928 | ES | Vice | 31 | soma das linhas = "Total:" da planilha; soma das linhas ≠ total do estado na planilha estadual (23/04/1928): ; só no total: Nelson Monteiro, Marcondes Allves de Souza |
| 1928 | PI | Governador | 31 | soma das linhas = "Total:" da planilha; 98 votos em linhas sem município casado (ficam só no total); soma das linhas ≠ total do estado na planilha estadual (07/04/1928): ; só no total: Humberto Area Leão |

Quando a soma dos municípios não fecha com o total do estado, o site mostra o total oficial do estado (data/oficial,
`oficial.py`) e o mapa com os municípios que a planilha traz. Exceções: Alagoas 1918 e Piauí 1912 (o total oficial anulou os votos
de candidatos impugnados — Gabino Besouro, 4.304; Coriolano de Carvalho, 1.845, e Areia Leão, 108 —, que estão na apuração por
município): fica a soma dos municípios, como a planilha a traz.

## Não entrou por município

- Minas Gerais 1894: as linhas são distritos, com o município marcado «Municipios(?)» e a aba «em andamento»: só o total do estado.
- Minas Gerais 1930: a própria aba avisa «IA foi utilizada… NÃO FORAM REVISADOS… NÃO UTILIZAR ainda»: só o total do estado.
- Pernambuco 1911 (Governador): por município só as apurações da oposição (Pequeno Jornal) e do governo (O Paiz); a oficial é por
  distrito eleitoral (Dantas Barreto 19.523 × Rosa e Silva 18.359): só o total do estado.
- Pernambuco, Governador 1919, 1922 (duas), 1926 e 1930: só por distrito eleitoral (1º, 2º e 3º), sem os municípios de cada um: só o total.
- Planilha «1902», aba São Paulo: só a Capital tem números; «Base Presidente/Vice-Presidente»: vazias.
- São Paulo 1920: aba «em andamento», só 5 municípios com números (1.831 votos de 80.123): entra assim, com o total oficial do estado.

## Totais de estado que ficaram de fora

- 1918 AL, Governador (12/03/1918): votos ilegíveis ou impugnados na planilha: Mal. Gabino Bezouro «votos na planilha: «4.304 (impugnado)»».
- 1891 AM, Governador (27/06/1891): eleição indireta (Assembleia/Congresso estadual).
- 1891 AM, Vice-governador (27/06/1891): eleição indireta (Assembleia/Congresso estadual).
- 1916 AM, Governador (apuração oposicionista) (1916): apuração paralela (vale a «apuracao oficial»).
- 1916 AM, Vice-governador (oposcionista) (1916): apuração paralela (vale a «apuracao oficial»).
- 1920 AM, Governador (apuração PRL) (14/07/1920): apuração paralela (vale a «apuracao oficial»).
- 1923 BA, Governador (parecer aceito originalmente) (29/12/1923): apuração paralela (vale a «parecer aceito apos intervencao federal»).
- 1912 CE, Presidente (governo) (11/04/1912): apuração paralela (vale a «oposicao»).
- 1912 CE, 1º Vice- Presidente (opisição) (11/04/1912): apuração paralela (vale a «oposicao»).
- 1920 CE, Presidente (op.) (11/04/1920): apuração paralela (vale a «gov.»).
- 1924 CE, Senador (17/02/1924): votos ilegíveis ou impugnados na planilha: José Pompeu Acioli «votos na planilha: «43.?05»».
- 1892 ES, Governador (02/05/1892 (indireta)): eleição indireta (Assembleia/Congresso estadual).
- 1899 GO, Senador (suplementar) (31/12/1899): segunda eleição do cargo no ano (fica a de 31/12/1899).
- 1909 GO, Presidente (governo) (02/03/1909): apuração paralela (vale a «oposicao»).
- 1891 MA, Governador (19/06/1891): eleição indireta (Assembleia/Congresso estadual).
- 1899 MT, Presidente (20/07/1899 (Suplementar)): segunda eleição do cargo no ano (fica a de 1899).
- 1891 MG, Presidente (1891 (indireta)): eleição indireta (Assembleia/Congresso estadual).
- 1891 MG, Vice-Presidente (1891 (indireta)): eleição indireta (Assembleia/Congresso estadual).
- 1912 PB, Senador (22/03/1912 (suplementar)): segunda eleição do cargo no ano (fica a de 30/01/1912).
- 1907 PR, Governador (20/10/1907 (anuladas)): apuração anulada.
- 1907 PR, 1º Vice-governador (20/10/1907 (anuladas)): apuração anulada.
- 1915 PR, 1º Vice-presidente (07/11/1915): votos ilegíveis ou impugnados na planilha: Joaquim Pereira «votos na planilha: «? (jornal cortado)»».
- 1892 PE, Governador (09/04/1892 (indireta)): eleição indireta (Assembleia/Congresso estadual).
- 1922 PE, Governador (05/09/1922): segunda eleição do cargo no ano (fica a de 27/05/1922).
- 1912 PI, Governador (07/04/1912): votos ilegíveis ou impugnados na planilha: Coriolano de Carvalho «votos na planilha: «1845 (impugnado)»», Areia Leão «votos na planilha: «108 (impugnado)»».
- 1916 PI, Governador (governistas) (07/04/1916): apuração paralela (vale a «dissidencia»).
- 1916 PI, Vice-Governador (governistas) (07/04/1916): apuração paralela (vale a «dissidencia»).
- 1915 RN, Senador (Suplementar) (30/01/1915): segunda eleição do cargo no ano (fica a de 30/01/1915).
- 1891 RS, Presidente (14/01/1891 (indireta)): eleição indireta (Assembleia/Congresso estadual).
- 1891 RJ, Governador (10/05/1891 (indireta)): eleição indireta (Assembleia/Congresso estadual).
- 1891 RJ, Vice-Governador (10/05/1891 (indireta)): eleição indireta (Assembleia/Congresso estadual).
- 1892 RJ, Presidente (09/04/1892 (indireta)): eleição indireta (Assembleia/Congresso estadual).
- 1892 RJ, Vice-Presidente (09/04/1892 (indireta)): eleição indireta (Assembleia/Congresso estadual).
- 1914 RJ, Presidente (apuração botelhista) (12/07/1914): apuração paralela (vale a «apuracao nilista»).
- 1922 RJ, Presidente (apuração Nilista) (09/07/1922 (anulada)): apuração anulada.
- 1922 RJ, Vice-Presidente (apuração Nilista) (09/07/1922 (anulada)): apuração anulada.
- 1894 SE, Presidente Estadual (gov.) (30/7/1894): apuração paralela (vale a «op.»).
- 1899 SE, Presidente Estadual (op.) (30/07/1899): apuração paralela (vale a «gov.»).
- 1899 SE, Vice-Presidente Estadual (op.) (30/07/1899): apuração paralela (vale a «gov.»).
- 1918 AL, Vice-Governador (12/03/1918): total oficial com candidato impugnado: fica a soma dos municípios.

## Presidente e Vice-Presidente (planilha «Dados República velha detalhados»)

Os totais por estado do site (1894–1930) são os mesmos da planilha de Ryden_BR, estado por estado, com uma exceção: 1906, Vice-Presidente,
Ceará — o site tinha Nilo Peçanha com 20 votos; a planilha traz 19.980 (99,73% de 20.034, o total da linha). Corrigido no site (CE e o
total do Brasil, 245.324 → 265.284, que é o «Total (Soma)» da planilha). A fonte passou a creditar Ryden_BR.

Não entrou (fica para depois):

- 1891: eleição indireta pelo Congresso Constituinte (votos por deputado e senador), não é voto popular.
- 1922: Vice-Presidente suplementar (Estácio Coimbra, 303.861 votos na soma dos estados): o site já tem o Vice de 1922 (Urbano Santos ×
  J. J. Seabra) no mesmo ano e não tem como mostrar duas eleições do mesmo cargo num ano.
- 1910: a «apuração oposicionista/civilista» (Cable 1976) ao lado da oficial; o site segue com a oficial.

## Planilhas sem acesso ou de outros períodos

- `1r15I2uFZzKl-sQvYMjgP-RIqiEuVxGsH6j8pd21uuJk`: «não encontrada ou indisponível» (Sheets e Drive).
- Rio Grande do Norte, Governador 1919 (link `1qSlC1FIE7hYA0DSuySlJjPuEhF7qcRPQwHPosbaya84` na planilha estadual): «não encontrada ou
  indisponível». O RN 1919 entrou só com o total do estado.
- `1y2uc1-XJFC3KAJIRZQ_gGyXkuuzEkdWcBYSQ66H6sRE` «Eleições legislativas império - Lei Saraiva» (1881–1889, por distrito eleitoral e
  por província): o site tem 1884 e 1886 por província; o resultado por distrito precisa da composição de cada distrito (fica para depois).
- `1oKlhknUQ4YNgvDb01FBOdVhnZUxqM2Maytc_ZXCnKjQ` «Lista de deputados império»: lista de eleitos, sem votos.
- `1UDuFPEt7Vmlqyx3I4P6Du2Pp-4nBX8M2ZDpMdABqkXo` «Rio de Janeiro - Municipal + Guanabara - Governo»: Guanabara 1962 (Vice) e 1965
  (Governador) e Prefeito do Rio 1985–1996, por zona eleitoral (bairros), créditos «Politicando o Brasil», não Ryden_BR; precisa da
  malha de zonas do Rio desses anos: fica para depois.
- `1tIc-1Gf-beL3Pm9yFWhlCmNkwX8_iX51QPOId_PL94E` «Eleição Regencial de 1835»: já está no site (1835).
- `1ufMGkCmRo0Cofe0x-F2Jd-vyo2RmSfgCk7OY8WL2Yi0`: a versão online de «Dados República velha detalhados» (acima).
- `119uMKbZUXQNw29vCqIJbHJjbpVDMBtR17UmPLWv2HaA` «1902»: Pernambuco por município (entrou).

## Municípios não casados

- 1892 SP: E. S. de Batatais, E. S. da Fortaleza, Jatai, Paraitinga (?), Penha, S. Sebastião da Alegria, S. Antonio da Alegria
- 1897 RJ: Santa Ana de Macaco
- 1898 MG: Vila do Cacacol
- 1898 SP: ? (Chute: Silveiras, pela outra cidade na comarca), Jatai
- 1902 MG: S. Caetano da Vargem Grande
- 1902 SP: Jatai
- 1904 SP: São F. de P. dos Pinheiros, Jatai
- 1908 SP: Pedras, Rio Claro (?), Jatai
- 1910 MG: Juguary, Pouso Alto (de novo?)
- 1912 SP: Jatai, Monte Alegre, São José do Barreto (Barreiro?)
- 1916 SP: Monte Alegre, S. B. do Rio Pardo, Itapapetinga, Jatai
- 1920 SP: Monte Alegre, S. B. do Rio Pardo, Itapapetinga, Jatai
- 1922 MG: Villa Mendes, Itabacuna
- 1928 PI: Marruás
