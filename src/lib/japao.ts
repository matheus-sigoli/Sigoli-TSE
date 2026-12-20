/** Japão: Câmara dos Representantes (proporcional e distrital, 2009–2026) e Câmara dos Conselheiros (2007–2025) por prefeitura;
 * em 2024 e 2026, também por município (ADR 0064). */
import type { EleicaoSimples, PaisSimples } from './simples';

const pr = (ano: number, data: string): EleicaoSimples => ({ slug: String(ano), ano, data, turno: 1, rotulo: 'Proporcional', cargo: 'proporcional' });
const di = (ano: number, data: string): EleicaoSimples => ({ slug: `dist-${ano}`, ano, data, turno: 1, rotulo: 'Distritos', cargo: 'distrital' });
const co = (ano: number, data: string): EleicaoSimples => ({ slug: `cons-${ano}`, ano, data, turno: 1, rotulo: 'Proporcional', cargo: 'conselheiros' });
const cp = (ano: number, data: string): EleicaoSimples => ({ slug: `consp-${ano}`, ano, data, turno: 1, rotulo: 'Prefeituras', cargo: 'conselheiros-pref' });
const SHU: [number, string][] = [[2026, '08/02/2026'], [2024, '27/10/2024'], [2021, '31/10/2021'], [2017, '22/10/2017'], [2014, '14/12/2014'], [2012, '16/12/2012'], [2009, '30/08/2009']];
const SAN: [number, string][] = [[2025, '20/07/2025'], [2022, '10/07/2022'], [2019, '21/07/2019'], [2016, '10/07/2016'], [2013, '21/07/2013'], [2007, '29/07/2007']];

const PREF = ['Hokkaidō', 'Aomori', 'Iwate', 'Miyagi', 'Akita', 'Yamagata', 'Fukushima', 'Ibaraki', 'Tochigi', 'Gunma', 'Saitama', 'Chiba', 'Tóquio',
  'Kanagawa', 'Niigata', 'Toyama', 'Ishikawa', 'Fukui', 'Yamanashi', 'Nagano', 'Gifu', 'Shizuoka', 'Aichi', 'Mie', 'Shiga', 'Quioto', 'Osaka', 'Hyōgo',
  'Nara', 'Wakayama', 'Tottori', 'Shimane', 'Okayama', 'Hiroshima', 'Yamaguchi', 'Tokushima', 'Kagawa', 'Ehime', 'Kōchi', 'Fukuoka', 'Saga', 'Nagasaki',
  'Kumamoto', 'Ōita', 'Miyazaki', 'Kagoshima', 'Okinawa'];
const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export const PAIS_JAPAO: PaisSimples = {
  id: 'japao', pasta: 'jp', nome: 'Japão', bandeira: '🇯🇵',
  eleicoes: [...SHU.map(([a, d]) => pr(a, d)), ...SHU.map(([a, d]) => di(a, d)), ...SAN.map(([a, d]) => co(a, d)), ...SAN.map(([a, d]) => cp(a, d))],
  cargos: {
    proporcional: { rotulo: 'Representantes (proporcional)', titulo: 'Câmara dos Representantes — voto proporcional (por partido)', marca: 'Representantes' },
    distrital: { rotulo: 'Representantes (distritos)', titulo: 'Câmara dos Representantes — distritos uninominais (votos por partido)', marca: 'Distritos' },
    conselheiros: { rotulo: 'Conselheiros (proporcional)', titulo: 'Câmara dos Conselheiros — voto proporcional nacional (por partido)', marca: 'Conselheiros' },
    'conselheiros-pref': { rotulo: 'Conselheiros (prefeituras)', titulo: 'Câmara dos Conselheiros — circunscrições das prefeituras (votos por partido)', marca: 'Prefeituras' },
  },
  padrao: '2026',
  niveis: [
    { obj: 'n1', id: 'prefeituras', rotulo: 'Prefeituras', un: ['prefeitura', 'prefeituras'], fem: true },
    { obj: 'n3', id: 'municipios', rotulo: 'Municípios', un: ['município', 'municípios'] },
  ],
  n1: Object.fromEntries(PREF.map((n, i) => [String(i + 1).padStart(2, '0'), [n, slug(n)]])),
  baseTexto: 'Percentuais sobre os votos válidos. No voto proporcional, as cadeiras são repartidas por blocos regionais (Representantes) ou no país inteiro (Conselheiros); nos distritos, vence o candidato mais votado.',
  fonte: 'Fonte: Ministério do Interior e Comunicações (総務省), resultados oficiais das eleições gerais (衆議院議員総選挙) e das eleições da Câmara dos Conselheiros (参議院議員通常選挙): tabelas por prefeitura e, em 2024 e 2026, por município (市区町村別得票数).',
  links: [
    ['MIC — resultados da Câmara dos Representantes 2026 (51ª eleição)', 'https://www.soumu.go.jp/senkyo/senkyo_s/data/shugiin51/index.html'],
    ['MIC — dados eleitorais (選挙関連資料)', 'https://www.soumu.go.jp/senkyo/senkyo_s/data/index.html'],
    ['MIC — English', 'https://www.soumu.go.jp/english/ms/index.html'],
    ['NDL — guia de pesquisa sobre eleições', 'https://ndlsearch.ndl.go.jp/en/rnavi/politics/post_204111'],
    ['e-Stat', 'https://www.e-stat.go.jp/en'],
  ],
  creditoMapa: 'Malha: municípios do 国土数値情報 N03 (MLIT, 2021), simplificada pelo SmartNews SMRI · Resultados: MIC (総務省)',
  semBrancos: true,
  notas: (x) => [
    'O voto em branco conta como inválido no Japão; o painel mostra só os votos inválidos.',
    x.cargo === 'distrital' || x.cargo === 'conselheiros-pref' ? 'Os votos dos candidatos estão somados por partido; os independentes (無所属) aparecem juntos, e os pequenos partidos sem registro nacional estão em «Outros partidos».' : '',
    x.ano >= 2024 && (x.cargo === 'proporcional' || x.cargo === 'distrital') ? 'Por município, o MIC publica só os votos de cada partido (sem eleitores nem votos inválidos); as cidades com distritos (区) aparecem por distrito, e Hamamatsu, que redividiu os seus em 2024, aparece inteira.' : '',
    x.ano < 2024 && (x.cargo === 'proporcional' || x.cargo === 'distrital') ? 'Antes de 2024, o MIC não publica em planilha os resultados por município; o mapa vai só por prefeitura.' : '',
    x.cargo === 'proporcional' || x.cargo === 'conselheiros' ? 'Os votos fracionários (按分票: votos em nomes que mais de um partido ou candidato tem) foram arredondados.' : '',
  ].filter(Boolean).join(' '),
};
