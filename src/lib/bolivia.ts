/** Bolívia: eleição presidencial 1979–2025 por departamento, província, município e recinto (ADR 0050, 0061). */
import type { EleicaoSimples, PaisSimples } from './simples';

const e = (ano: number, data: string, turno: 1 | 2 = 1): EleicaoSimples =>
  ({ slug: turno === 2 ? `${ano}-2t` : String(ano), ano, data, turno, rotulo: turno === 2 ? '2º turno' : '1º turno', ...(ano >= 2014 ? { locais: true } : {}) });

export const PAIS_BOLIVIA: PaisSimples = {
  id: 'bolivia', pasta: 'bo', nome: 'Bolívia', bandeira: '🇧🇴',
  eleicoes: [
    e(2025, '17/08/2025'), e(2025, '19/10/2025', 2), e(2020, '18/10/2020'), e(2014, '12/10/2014'), e(2009, '06/12/2009'), e(2005, '18/12/2005'),
    e(2002, '30/06/2002'), e(1997, '01/06/1997'), e(1993, '06/06/1993'), e(1989, '07/05/1989'), e(1985, '14/07/1985'), e(1980, '29/06/1980'), e(1979, '01/07/1979'),
  ],
  padrao: '2025-2t',
  niveis: [
    { obj: 'n1', id: 'departamentos', rotulo: 'Departamentos', un: ['departamento', 'departamentos'] },
    { obj: 'n2', id: 'provincias', rotulo: 'Províncias', un: ['província', 'províncias'], fem: true },
    { obj: 'n3', id: 'municipios', rotulo: 'Municípios', un: ['município', 'municípios'] },
    { obj: 'lv', id: 'locais', rotulo: 'Recintos', un: ['recinto', 'recintos'] },
  ],
  n1: {
    '01': ['Chuquisaca', 'chuquisaca'], '02': ['La Paz', 'la-paz'], '03': ['Cochabamba', 'cochabamba'], '04': ['Oruro', 'oruro'],
    '05': ['Potosí', 'potosi'], '06': ['Tarija', 'tarija'], '07': ['Santa Cruz', 'santa-cruz'], '08': ['Beni', 'beni'], '09': ['Pando', 'pando'],
  },
  baseTexto: 'Percentuais sobre os votos válidos (sem brancos e nulos), como no Órgano Electoral Plurinacional.',
  fonte: 'Fonte: resultados oficiais do Órgano Electoral Plurinacional (OEP), por mesa desde 2005, reunidos em formato aberto (CC0) pelo projeto datosbolivia/elecciones2025. O total do país inclui os votos no exterior (desde 2009), que não aparecem no mapa.',
  links: [
    ['datosbolivia — elecciones2025 (dados abertos)', 'https://datosbolivia.github.io/elecciones2025/'],
    ['Lab TecnoSocial — 2ª volta 2025', 'https://resultados-2davuelta.labtecnosocial.org/'],
    ['OEP — cómputo oficial', 'https://computo.oep.org.bo/'],
  ],
  creditoMapa: 'Malha: municípios do COD-AB da OCHA (GeoBolivia), com os códigos do INE/OEP · Recintos: pontos do datosbolivia · Resultados: OEP',
  notas: (x) => (x.ano <= 1980
    ? 'Nesta eleição a fonte só traz o resultado por departamento.'
    : x.ano <= 1993
      ? 'Até 1993 a fonte traz o resultado por província (malha atual; províncias criadas depois ficam em branco).'
      : 'Por município na malha atual: municípios criados depois da eleição ficam em branco, e o voto aparece no município de origem.')
    + (x.locais ? ' Recintos (escolha um departamento): cada círculo é um local de votação, no ponto reunido pelo datosbolivia a partir da geografia eleitoral do OEP.' : x.ano >= 2005 ? ' Em 2005 e 2009 a fonte não traz o código do recinto, e não há mapa por local.' : '')
    + (x.ano === 2025 ? ' O Territorio Indígena Multiétnico (Beni) não tem área própria na malha e fica fora do mapa, mas entra no total.' : '')
    + ' A eleição de 2019, anulada, não entrou.',
};
