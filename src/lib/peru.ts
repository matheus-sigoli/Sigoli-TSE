/** Peru: eleição presidencial por departamento, província e distrito (ADR 0036) e, no 2º turno de 2026, por local de votação (ADR 0060). */
import type { EleicaoSimples, PaisSimples } from './simples';

const e = (ano: number, data: string, turno: 1 | 2 = 1): EleicaoSimples =>
  ({ slug: turno === 2 ? `${ano}-2v` : String(ano), ano, data, turno, rotulo: turno === 2 ? '2º turno' : '1º turno', ...(ano === 2026 && turno === 2 ? { locais: true } : {}) });

export const PAIS_PERU: PaisSimples = {
  id: 'peru', pasta: 'pe', nome: 'Peru', bandeira: '🇵🇪',
  eleicoes: [
    e(2026, '12/04/2026'), e(2026, '07/06/2026', 2), e(2021, '11/04/2021'), e(2021, '06/06/2021', 2),
    e(2016, '10/04/2016'), e(2016, '05/06/2016', 2), e(2011, '10/04/2011'), e(2011, '05/06/2011', 2),
    e(2006, '09/04/2006'), e(2006, '04/06/2006', 2), e(2001, '08/04/2001'), e(2001, '03/06/2001', 2),
    e(2000, '09/04/2000'), e(2000, '28/05/2000', 2), e(1995, '09/04/1995'), e(1990, '08/04/1990'), e(1990, '10/06/1990', 2),
    e(1985, '14/04/1985'), e(1980, '18/05/1980'), e(1963, '09/06/1963'), e(1962, '10/06/1962'), e(1956, '17/06/1956'),
    e(1950, '02/07/1950'), e(1945, '10/06/1945'), e(1939, '22/10/1939'), e(1936, '11/10/1936'), e(1931, '11/10/1931'),
  ],
  padrao: '2026-2v',
  niveis: [
    { obj: 'n1', id: 'departamentos', rotulo: 'Departamentos', un: ['departamento', 'departamentos'] },
    { obj: 'n2', id: 'provincias', rotulo: 'Províncias', un: ['província', 'províncias'], fem: true },
    { obj: 'n3', id: 'distritos', rotulo: 'Distritos', un: ['distrito', 'distritos'] },
    { obj: 'lv', id: 'locais', rotulo: 'Locais', un: ['local de votação', 'locais de votação'] },
  ],
  n1: {
    '01': ['Amazonas', 'amazonas'], '02': ['Áncash', 'ancash'], '03': ['Apurímac', 'apurimac'], '04': ['Arequipa', 'arequipa'],
    '05': ['Ayacucho', 'ayacucho'], '06': ['Cajamarca', 'cajamarca'], '07': ['Callao', 'callao'], '08': ['Cusco', 'cusco'],
    '09': ['Huancavelica', 'huancavelica'], 10: ['Huánuco', 'huanuco'], 11: ['Ica', 'ica'], 12: ['Junín', 'junin'],
    13: ['La Libertad', 'la-libertad'], 14: ['Lambayeque', 'lambayeque'], 15: ['Lima', 'lima'], 16: ['Loreto', 'loreto'],
    17: ['Madre de Dios', 'madre-de-dios'], 18: ['Moquegua', 'moquegua'], 19: ['Pasco', 'pasco'], 20: ['Piura', 'piura'],
    21: ['Puno', 'puno'], 22: ['San Martín', 'san-martin'], 23: ['Tacna', 'tacna'], 24: ['Tumbes', 'tumbes'], 25: ['Ucayali', 'ucayali'],
  },
  baseTexto: 'Percentuais sobre os votos válidos, como na ONPE.',
  fonte: 'Fonte: Base de Datos do Infogob (Jurado Nacional de Elecciones), com os resultados oficiais da ONPE.',
  links: [['infogob.jne.gob.pe', 'https://infogob.jne.gob.pe/'], ['onpe.gob.pe', 'https://www.onpe.gob.pe/elecciones/'], ['onpe-scraper-2026-2 (mesa a mesa, 2º turno 2026)', 'https://github.com/oscarzamora/onpe-scraper-2026-2'], ['ESCALE — padrão de instituições educativas (MINEDU)', 'https://escale.minedu.gob.pe/web/inicio/padron-de-iiee']],
  creditoMapa: 'Malha: distritos do INEI (2025, via PNUD) · Resultados: Infogob (JNE)',
  notas: (x) => (x.ano <= 2016
    ? 'Até 2016 o Infogob só traz o resultado por departamento (distrito electoral).'
      + (x.ano <= 1939 ? ' Pasco ainda fazia parte de Junín e aparece com o resultado dele.' : '')
      + (x.ano <= 1980 ? ' Ucayali ainda fazia parte de Loreto e aparece com o resultado dele.' : '')
    : 'Distritos criados depois da malha usada contam só na província e no departamento.'
      + (x.locais ? ' Locais de votação (escolha um departamento): resultados mesa a mesa da ONPE (extraídos do site da ONPE pelo projeto aberto onpe-scraper-2026-2), somados por local. A ONPE não publica as coordenadas dos locais; cada um foi posto no ponto da escola de mesmo nome no mesmo distrito (padrão de instituições educativas do MINEDU). Cerca de 4% dos votos estão em locais sem par e ficam fora do mapa de locais, mas continuam no distrito.' : '')),
};
export { e as eleicaoPeru };
