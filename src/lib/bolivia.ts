/** Bolívia: eleição presidencial por departamento, 2005–2025 (ADR 0050). */
import type { EleicaoSimples, PaisSimples } from './simples';

const e = (ano: number, data: string, turno: 1 | 2 = 1): EleicaoSimples =>
  ({ slug: turno === 2 ? `${ano}-2t` : String(ano), ano, data, turno, rotulo: turno === 2 ? '2º turno' : '1º turno' });

export const PAIS_BOLIVIA: PaisSimples = {
  id: 'bolivia', pasta: 'bo', nome: 'Bolívia', bandeira: '🇧🇴',
  eleicoes: [e(2025, '17/08/2025'), e(2025, '19/10/2025', 2), e(2020, '18/10/2020'), e(2014, '12/10/2014'), e(2009, '06/12/2009'), e(2005, '18/12/2005')],
  padrao: '2025-2t',
  niveis: [{ obj: 'n1', id: 'departamentos', rotulo: 'Departamentos', un: ['departamento', 'departamentos'] }],
  n1: {
    '01': ['Chuquisaca', 'chuquisaca'], '02': ['La Paz', 'la-paz'], '03': ['Cochabamba', 'cochabamba'], '04': ['Oruro', 'oruro'],
    '05': ['Potosí', 'potosi'], '06': ['Tarija', 'tarija'], '07': ['Santa Cruz', 'santa-cruz'], '08': ['Beni', 'beni'], '09': ['Pando', 'pando'],
  },
  baseTexto: 'Percentuais sobre os votos válidos (sem brancos e nulos), como no Órgano Electoral Plurinacional.',
  fonte: 'Fonte: tabelas por departamento dos artigos da Wikipedia em espanhol, que citam o Órgano Electoral Plurinacional (OEP). Sem os votos no exterior.',
  links: [
    ['Wikipedia — Elecciones generales de Bolivia de 2025', 'https://es.wikipedia.org/wiki/Elecciones_generales_de_Bolivia_de_2025'],
    ['OEP — cómputo oficial', 'https://computo.oep.org.bo/'],
  ],
  creditoMapa: 'Malha: geoBoundaries (departamentos) · Resultados: OEP, via Wikipedia',
  notas: () => 'Por enquanto só por departamento: o resultado por município e por mesa está no cómputo do OEP, que o site ainda não consegue baixar. A eleição de 2019, anulada, não entrou.',
};
