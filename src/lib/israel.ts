/** Israel: eleições para o Knesset (16ª–25ª, 2003–2022) por distrito e autoridade local (ADR 0126). */
import type { EleicaoSimples, PaisSimples } from './simples';

const e = (slug: string, ano: number, data: string, rotulo = 'Turno único'): EleicaoSimples => ({ slug, ano, data, turno: 1, rotulo, cargo: 'knesset' });
export const PAIS_ISRAEL: PaisSimples = {
  id: 'israel', pasta: 'il', nome: 'Israel', bandeira: '🇮🇱',
  eleicoes: [
    e('2022', 2022, '01/11/2022'), e('2021', 2021, '23/03/2021'), e('2020', 2020, '02/03/2020'),
    e('2019-04', 2019, '09/04/2019', 'Abril'), e('2019-09', 2019, '17/09/2019', 'Setembro'),
    e('2015', 2015, '17/03/2015'), e('2013', 2013, '22/01/2013'), e('2009', 2009, '10/02/2009'), e('2006', 2006, '28/03/2006'), e('2003', 2003, '28/01/2003'),
  ],
  cargos: { knesset: { rotulo: 'Knesset', titulo: 'Knesset (voto por lista, círculo nacional único)', marca: 'Knesset' } },
  padrao: '2022',
  niveis: [
    { obj: 'n1', id: 'distritos', rotulo: 'Distritos', un: ['distrito', 'distritos'] },
    { obj: 'n3', id: 'autoridades', rotulo: 'Autoridades locais', un: ['autoridade local', 'autoridades locais'], fem: true },
  ],
  n1: {
    JM: ['Jerusalém', 'jerusalem'], N: ['Norte', 'norte'], H: ['Haifa', 'haifa'], C: ['Centro', 'centro'], TA: ['Tel Aviv', 'tel-aviv'],
    S: ['Sul', 'sul'], JS: ['Judeia e Samaria', 'judeia-e-samaria'],
  },
  baseTexto: 'Percentuais sobre os votos válidos (כשרים). As 120 cadeiras são repartidas num círculo nacional único entre as listas acima da cláusula de barreira.',
  fonte: 'Fonte: Comissão Central de Eleições para o Knesset (ועדת הבחירות המרכזית), resultados oficiais por urna (data.gov.il, conjunto «votes-knesset»), somados por localidade; nomes das listas: anexo do memorando oficial de resultados de cada eleição (gov.il); distrito e autoridade de cada localidade: dicionários do governo (data.gov.il).',
  links: [
    ['Comissão Central de Eleições — histórico', 'https://www.gov.il/en/pages/election-committee-history'],
    ['data.gov.il — resultados das eleições (votes-knesset)', 'https://data.gov.il/dataset/votes-knesset'],
  ],
  creditoMapa: 'Malha: limites administrativos do OpenStreetMap (© colaboradores do OSM, ODbL) · Resultados: Comissão Central de Eleições (data.gov.il)',
  semBrancos: true,
  notas: () => [
    'Não há voto em branco em Israel: o painel mostra só os votos inválidos (פסולים).',
    'Os «envelopes duplos/externos» (soldados, diplomatas, presos, hospitalizados) não têm localidade: entram só no total do país.',
    'Distritos e autoridades seguem a divisão administrativa israelense (Escritório Central de Estatística), que inclui a Judeia e Samaria (Cisjordânia), Jerusalém Oriental e as Colinas de Golã.',
    'Localidades fora do dicionário atual (aldeias beduínas e assentamentos extintos, como os de Gaza em 2003) entram só no total do país. Algumas autoridades sem polígono no OpenStreetMap (Modi\'in Illit, Maghar, Daliyat al-Karmel e outras) ficam sem área no mapa, mas estão no total do distrito.',
  ].join(' '),
};
