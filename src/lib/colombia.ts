/** Colômbia: eleição presidencial por departamento e município, 1958–2026, e só por departamento em 2022 (2º turno) (ADR 0047, 0058) e, no 2º turno de 2026, por local de votação (ADR 0060). */
import type { EleicaoSimples, PaisSimples } from './simples';

const e = (ano: number, data: string, turno: 1 | 2 = 1): EleicaoSimples =>
  ({ slug: turno === 2 ? `${ano}-2t` : String(ano), ano, data, turno, rotulo: turno === 2 ? '2º turno' : '1º turno', ...(ano === 2026 && turno === 2 ? { locais: true } : {}) });


export const PAIS_COLOMBIA: PaisSimples = {
  id: 'colombia', pasta: 'co', nome: 'Colômbia', bandeira: '🇨🇴',
  eleicoes: [
    e(2026, '31/05/2026'), e(2026, '21/06/2026', 2), e(2022, '29/05/2022'), e(2022, '19/06/2022', 2),
    e(2018, '27/05/2018'), e(2018, '17/06/2018', 2), e(2014, '25/05/2014'), e(2014, '15/06/2014', 2),
    e(2010, '30/05/2010'), e(2010, '20/06/2010', 2), e(2006, '28/05/2006'), e(2002, '26/05/2002'),
    e(1998, '31/05/1998'), e(1998, '21/06/1998', 2), e(1994, '29/05/1994'), e(1994, '19/06/1994', 2),
    e(1990, '27/05/1990'), e(1986, '25/05/1986'), e(1982, '30/05/1982'), e(1978, '04/06/1978'), e(1974, '21/04/1974'),
    e(1970, '19/04/1970'), e(1966, '01/05/1966'), e(1962, '06/05/1962'), e(1958, '04/05/1958'),
  ],
  cargos: {
    presidente: { rotulo: 'Presidenciais', titulo: 'Presidente', marca: 'Presidente' },
  },
  padrao: '2026-2t',
  niveis: [
    { obj: 'n1', id: 'departamentos', rotulo: 'Departamentos', un: ['departamento', 'departamentos'] },
    { obj: 'n3', id: 'municipios', rotulo: 'Municípios', un: ['município', 'municípios'] },
    { obj: 'lv', id: 'locais', rotulo: 'Locais', un: ['local de votação', 'locais de votação'] },
  ],
  n1: {
    '05': ['Antioquia', 'antioquia'],
    '08': ['Atlántico', 'atlantico'],
    '11': ['Bogotá', 'bogota'],
    '13': ['Bolívar', 'bolivar'],
    '15': ['Boyacá', 'boyaca'],
    '17': ['Caldas', 'caldas'],
    '18': ['Caquetá', 'caqueta'],
    '19': ['Cauca', 'cauca'],
    '20': ['Cesar', 'cesar'],
    '23': ['Córdoba', 'cordoba'],
    '25': ['Cundinamarca', 'cundinamarca'],
    '27': ['Chocó', 'choco'],
    '41': ['Huila', 'huila'],
    '44': ['La Guajira', 'la-guajira'],
    '47': ['Magdalena', 'magdalena'],
    '50': ['Meta', 'meta'],
    '52': ['Nariño', 'narino'],
    '54': ['Norte de Santander', 'norte-de-santander'],
    '63': ['Quindío', 'quindio'],
    '66': ['Risaralda', 'risaralda'],
    '68': ['Santander', 'santander'],
    '70': ['Sucre', 'sucre'],
    '73': ['Tolima', 'tolima'],
    '76': ['Valle del Cauca', 'valle-del-cauca'],
    '81': ['Arauca', 'arauca'],
    '85': ['Casanare', 'casanare'],
    '86': ['Putumayo', 'putumayo'],
    '88': ['San Andrés e Providência', 'san-andres'],
    '91': ['Amazonas', 'amazonas'],
    '94': ['Guainía', 'guainia'],
    '95': ['Guaviare', 'guaviare'],
    '97': ['Vaupés', 'vaupes'],
    '99': ['Vichada', 'vichada'],
  },
  baseTexto: 'Percentuais sobre os votos dados a candidatos (sem brancos e nulos). Na Colômbia o voto em branco conta como válido, por isso os percentuais oficiais são um pouco menores.',
  fonte: 'Fontes: Registraduría Nacional del Estado Civil — CEDAE, «Datos para la democracia» (resultados por município: Presidente 1958–2018, no espelho da Datasketch); 2022: escrutínio definitivo mesa a mesa da Registraduría, publicado pela MOE (Misión de Observación Electoral), somado por município. 2026: pré-contagem (preconteo) da Registraduría, município a município. 2022 (2º turno): tabelas por departamento da Wikipedia em espanhol.',
  links: [
    ['Registraduría — preconteo 2026, 1ª vuelta', 'https://resultadosprecpresidente2026-1v.registraduria.gov.co/'],
    ['Registraduría — preconteo 2026, 2ª vuelta', 'https://resultadosprecpresidente2026-2v.registraduria.gov.co/'],
    ['Registraduría — DIVIPOLE 2026 (puestos con coordenadas)', 'https://wapp.registraduria.gov.co/electoral/2026/congreso-de-la-republica/'],
    ['Wikipedia — Elecciones presidenciales de Colombia de 2022', 'https://es.wikipedia.org/wiki/Elecciones_presidenciales_de_Colombia_de_2022'],
    ['CEDAE (Datasketch) — descarga los datos', 'https://cedae.datasketch.co/datos-democracia/resultados-electorales/descarga-los-datos/'],
    ['Registraduría — CEDAE, resultados electorales', 'https://cedae.registraduria.gov.co/datos-para-la-democracia/resultados-electorales/descarga-datos'],
    ['MOE — escrutinio definitivo 1ª vuelta 2022', 'https://www.moe.org.co/wp-content/uploads/2022/06/Escrutinio-definitivo-1ra-vuelta-presidencial-2022.xlsx'],
  ],
  creditoMapa: 'Malha: departamentos e municípios do DANE (COD-AB, OCHA/HDX, 2020) · Resultados: Registraduría Nacional del Estado Civil',
  notas: (x) => [
    x.ano === 2026 ? 'Pré-contagem (preconteo) da Registraduría, com 100% das mesas (2º turno: 99,99%); no 1º turno a Registraduría informou 99,94% de coincidência com o escrutínio oficial. Nuevo Belén de Bajira (criado em 2022) ainda não está na malha e vai somado a Riosucio.' + (x.turno === 2 ? ' Locais de votação (escolha um departamento): a pré-contagem de cada puesto, no ponto das coordenadas da DIVIPOLE 2026 da Registraduría.' : '')
      : 'A fonte não traz o eleitorado de cada município, por isso não há comparecimento. Municípios criados depois da eleição aparecem em cinza.',
    x.ano <= 1970 ? 'Frente Nacional (1958–1974): liberais e conservadores se alternavam na Presidência; em 1962 os votos em Alfonso López Michelsen (MRL), liberal num ano reservado aos conservadores, foram anulados.' : '',
    x.ano === 2022 && x.turno === 2 ? 'Esta eleição está só por departamento, com as tabelas da Wikipedia em espanhol (contagem da Registraduría): o resultado por município ainda não está em dados abertos que o site consiga baixar.' : '',
  ].filter(Boolean).join(' '),
};
