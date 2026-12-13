/** Peru: eleição presidencial por departamento, província e distrito (ADR 0036). */
import type { EleicaoSimples, PaisSimples } from './simples';

const e = (ano: number, data: string, turno: 1 | 2 = 1): EleicaoSimples =>
  ({ slug: turno === 2 ? `${ano}-2v` : String(ano), ano, data, turno, rotulo: turno === 2 ? '2ª vuelta' : '1ª vuelta' });

export const PAIS_PERU: PaisSimples = {
  id: 'peru', pasta: 'pe', nome: 'Peru', bandeira: '🇵🇪',
  eleicoes: [] as EleicaoSimples[],
  padrao: '',
  niveis: [
    { obj: 'n1', id: 'departamentos', rotulo: 'Departamentos', un: ['departamento', 'departamentos'] },
    { obj: 'n2', id: 'provincias', rotulo: 'Províncias', un: ['província', 'províncias'], fem: true },
    { obj: 'n3', id: 'distritos', rotulo: 'Distritos', un: ['distrito', 'distritos'] },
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
  fonte: 'Fonte: Infogob (Jurado Nacional de Elecciones) e ONPE.',
  links: [['infogob.jne.gob.pe', 'https://infogob.jne.gob.pe/'], ['onpe.gob.pe', 'https://www.onpe.gob.pe/elecciones/']],
  creditoMapa: 'Malha: distritos do INEI · Resultados: Infogob/ONPE',
};
export { e as eleicaoPeru };
