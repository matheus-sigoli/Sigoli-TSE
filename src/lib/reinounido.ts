/** Reino Unido: eleições gerais para a Câmara dos Comuns por circunscrição, 2010–2024 (ADR 0065). */
import type { EleicaoSimples, PaisSimples } from './simples';

const e = (ano: number, data: string, malha?: string): EleicaoSimples => ({ slug: String(ano), ano, data, turno: 1, rotulo: 'Eleição geral', cargo: 'comuns', ...(malha ? { malha } : {}) });

export const PAIS_REINOUNIDO: PaisSimples = {
  id: 'reinounido', pasta: 'uk', nome: 'Reino Unido', bandeira: '🇬🇧',
  eleicoes: [
    e(2024, '04/07/2024'),
    { slug: '2019-nocional', ano: 2019, data: '12/12/2019', turno: 1, rotulo: 'Nas circunscrições de 2024 (estimativa)', cargo: 'comuns' },
    e(2019, '12/12/2019', 'c2010'), e(2017, '08/06/2017', 'c2010'), e(2015, '07/05/2015', 'c2010'), e(2010, '06/05/2010', 'c2010'),
  ],
  cargos: { comuns: { rotulo: 'Câmara dos Comuns', titulo: 'Câmara dos Comuns (eleição geral)', marca: 'Comuns' } },
  padrao: '2024',
  niveis: [
    { obj: 'n1', id: 'regioes', rotulo: 'Regiões e nações', un: ['região', 'regiões'], fem: true },
    { obj: 'n3', id: 'circunscricoes', rotulo: 'Circunscrições', un: ['circunscrição', 'circunscrições'], fem: true },
  ],
  n1: {
    '01': ['Nordeste da Inglaterra', 'nordeste'], '02': ['Noroeste da Inglaterra', 'noroeste'], '03': ['Yorkshire e Humber', 'yorkshire'],
    '04': ['East Midlands', 'east-midlands'], '05': ['West Midlands', 'west-midlands'], '06': ['Leste da Inglaterra', 'leste'], '07': ['Londres', 'londres'],
    '08': ['Sudeste da Inglaterra', 'sudeste'], '09': ['Sudoeste da Inglaterra', 'sudoeste'], '10': ['País de Gales', 'gales'], '11': ['Escócia', 'escocia'],
    '12': ['Irlanda do Norte', 'irlanda-do-norte'],
  },
  baseTexto: 'Percentuais sobre os votos válidos. Cada circunscrição elege um deputado: vence o candidato mais votado (first past the post).',
  fonte: 'Fonte: resultados da Câmara dos Comuns (electionresults.parliament.uk, base aberta ukparliament/psephology), com os dados da House of Commons Library; a estimativa de 2019 nas circunscrições de 2024 é a da própria Commons Library.',
  links: [
    ['Election results — UK Parliament', 'https://electionresults.parliament.uk/'],
    ['House of Commons Library — elections data', 'https://commonslibrary.parliament.uk/tag/elections-data/'],
    ['Electoral Commission — how votes are counted', 'https://www.electoralcommission.org.uk/voting-and-elections/how-elections-work/how-votes-are-counted'],
    ['LEAP — Local Elections Archive Project (Andrew Teale)', 'https://www.andrewteale.me.uk/leap/'],
    ['Elections Centre', 'https://www.electionscentre.co.uk/?page_id=2393'],
  ],
  creditoMapa: 'Malha: circunscrições do ONS (Open Geography Portal), de 2024 e de 2010–2019 · Resultados: Câmara dos Comuns',
  semBrancos: true,
  notas: (x) => [
    x.slug === '2019-nocional' ? 'Estimativa (nocional) da House of Commons Library: como teria sido o resultado de 2019 com as circunscrições usadas desde 2024.' : '',
    'Os votos do Partido Trabalhista incluem os candidatos «Labour and Co-operative». Só o independente mais votado de cada circunscrição aparece em «Independentes»; os demais e os pequenos partidos estão em «Outros».',
    'O Speaker (presidente da Câmara) concorre sem partido e, por tradição, os grandes partidos não lançam candidatos contra ele.',
    x.ano < 2024 ? 'Votos inválidos e eleitorado como publicados pela Câmara; o voto em branco conta como inválido.' : '',
  ].filter(Boolean).join(' '),
};
