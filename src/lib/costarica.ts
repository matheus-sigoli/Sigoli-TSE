/** Costa Rica: presidente 1953–2026 (por distrito desde 2002) e deputados 2002–2026 por distrito (ADR 0050, 0055, 0062). */
import type { EleicaoSimples, PaisSimples } from './simples';

const e = (ano: number, data: string, turno: 1 | 2 = 1): EleicaoSimples =>
  ({ slug: turno === 2 ? `${ano}-2t` : String(ano), ano, data, turno, rotulo: turno === 2 ? '2º turno' : '1º turno', cargo: 'presidente' });
const d = (ano: number, data: string): EleicaoSimples => ({ slug: `dip-${ano}`, ano, data, turno: 1, rotulo: 'Turno único', cargo: 'diputados' });

export const PAIS_COSTARICA: PaisSimples = {
  id: 'costarica', pasta: 'cr', nome: 'Costa Rica', bandeira: '🇨🇷',
  eleicoes: [e(2026, '01/02/2026'), e(2022, '06/02/2022'), e(2022, '03/04/2022', 2), e(2018, '04/02/2018'), e(2018, '01/04/2018', 2), e(2014, '02/02/2014'), e(2014, '06/04/2014', 2), e(2010, '07/02/2010'),
    e(2006, '05/02/2006'), e(2002, '03/02/2002'), e(2002, '07/04/2002', 2), e(1998, '01/02/1998'), e(1994, '06/02/1994'), e(1990, '04/02/1990'), e(1986, '02/02/1986'),
    e(1982, '07/02/1982'), e(1978, '05/02/1978'), e(1974, '03/02/1974'), e(1970, '01/02/1970'), e(1966, '06/02/1966'),
    e(1962, '04/02/1962'), e(1958, '02/02/1958'), e(1953, '26/07/1953'),
    d(2026, '01/02/2026'), d(2022, '06/02/2022'), d(2018, '04/02/2018'), d(2014, '02/02/2014'), d(2010, '07/02/2010'), d(2006, '05/02/2006'), d(2002, '03/02/2002')],
  cargos: {
    presidente: { rotulo: 'Presidenciais', titulo: 'Presidente', marca: 'Presidente' },
    diputados: { rotulo: 'Deputados', titulo: 'Deputados (Asamblea Legislativa, por partido)', marca: 'Deputados' },
  },
  padrao: '2026',
  niveis: [
    { obj: 'n1', id: 'provincias', rotulo: 'Províncias', un: ['província', 'províncias'], fem: true },
    { obj: 'n2', id: 'cantoes', rotulo: 'Cantões', un: ['cantão', 'cantões'] },
    { obj: 'n3', id: 'distritos', rotulo: 'Distritos', un: ['distrito', 'distritos'] },
  ],
  n1: {
    '01': ['San José', 'san-jose'], '02': ['Alajuela', 'alajuela'], '03': ['Cartago', 'cartago'], '04': ['Heredia', 'heredia'],
    '05': ['Guanacaste', 'guanacaste'], '06': ['Puntarenas', 'puntarenas'], '07': ['Limón', 'limon'],
  },
  baseTexto: 'Percentuais sobre os votos válidos, como no Tribunal Supremo de Elecciones.',
  fonte: 'Fonte: «Cómputo de votos» do Tribunal Supremo de Elecciones (TSE), por cantão e distrito administrativo, de 2002 a 2026; até 1998, as tabelas por província da Wikipedia em espanhol, que citam o TSE. Sem o voto no exterior.',
  links: [
    ['TSE — Estadísticas de procesos electorales', 'https://www.tse.go.cr/estadisticas_elecciones.html'],
    ['TSE — Resultados electorales', 'https://www.tse.go.cr/resultados.html'],
    ['TSE — Atlas electoral', 'http://atlaselectoral.tse.go.cr/'],
  ],
  creditoMapa: 'Malha: cantões e distritos do COD-AB da OCHA (INEC/IGN), com os códigos do TSE · Resultados: TSE',
  notas: (x) => (x.ano < 2002
    ? 'Até 1998 só por província (tabelas da Wikipedia, que citam o TSE).'
    : 'Por distrito administrativo na divisão atual: os distritos que viraram cantões (Río Cuarto, Monteverde e Puerto Jiménez) aparecem no cantão novo, e os criados depois da eleição ficam em branco. A Ilha do Coco fica fora do desenho.')
    + (x.cargo === 'diputados' ? ' Deputados: o voto em cada lista; as cadeiras são repartidas por província.' : ''),
};
