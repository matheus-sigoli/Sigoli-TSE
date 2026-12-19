/** Costa Rica: eleição presidencial por província, 1953–2018 (ADR 0050, 0055). */
import type { EleicaoSimples, PaisSimples } from './simples';

const e = (ano: number, data: string, turno: 1 | 2 = 1): EleicaoSimples =>
  ({ slug: turno === 2 ? `${ano}-2t` : String(ano), ano, data, turno, rotulo: turno === 2 ? '2º turno' : '1º turno' });

export const PAIS_COSTARICA: PaisSimples = {
  id: 'costarica', pasta: 'cr', nome: 'Costa Rica', bandeira: '🇨🇷',
  eleicoes: [e(2018, '04/02/2018'), e(2018, '01/04/2018', 2), e(2014, '02/02/2014'), e(2014, '06/04/2014', 2), e(2010, '07/02/2010'),
    e(2006, '05/02/2006'), e(2002, '03/02/2002'), e(2002, '07/04/2002', 2), e(1998, '01/02/1998'), e(1994, '06/02/1994'), e(1990, '04/02/1990'), e(1986, '02/02/1986'),
    e(1982, '07/02/1982'), e(1978, '05/02/1978'), e(1974, '03/02/1974'), e(1970, '01/02/1970'), e(1966, '06/02/1966'),
    e(1962, '04/02/1962'), e(1958, '02/02/1958'), e(1953, '26/07/1953')],
  padrao: '2018-2t',
  niveis: [{ obj: 'n1', id: 'provincias', rotulo: 'Províncias', un: ['província', 'províncias'], fem: true }],
  n1: {
    '01': ['San José', 'san-jose'], '02': ['Alajuela', 'alajuela'], '03': ['Cartago', 'cartago'], '04': ['Heredia', 'heredia'],
    '05': ['Guanacaste', 'guanacaste'], '06': ['Puntarenas', 'puntarenas'], '07': ['Limón', 'limon'],
  },
  baseTexto: 'Percentuais sobre os votos válidos, como no Tribunal Supremo de Elecciones.',
  fonte: 'Fonte: tabelas por província dos artigos da Wikipedia em espanhol, que citam o Tribunal Supremo de Elecciones (TSE). Sem brancos, nulos e voto no exterior.',
  links: [
    ['Wikipedia — Elecciones generales de Costa Rica de 2018', 'https://es.wikipedia.org/wiki/Elecciones_generales_de_Costa_Rica_de_2018'],
    ['TSE — resultados 2026', 'https://www.tse.go.cr/2026/consolidado.html'],
  ],
  creditoMapa: 'Malha: geoBoundaries (províncias) · Resultados: TSE, via Wikipedia',
  notas: () => 'Por enquanto só por província. 2022 e 2026 ficam para quando o arquivo do TSE (por cantão e distrito) estiver aqui: a Wikipedia só traz porcentagens por província nesses anos.',
};
