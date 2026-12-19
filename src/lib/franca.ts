/**
 * França: presidenciais (1965–2022), legislativas (1958–2024) e europeias (1999–2024) por departamento, comuna e,
 * onde os códigos casam com os contornos do REU, por bureau de vote (ADR 0046, 0054).
 */
import type { EleicaoSimples, PaisSimples } from './simples';
import BUREAUX_FR from './franca-bureaux.json';

// malha de comunas de cada eleição: a do ano com malha própria mais próximo antes dela
const MALHA = (ano: number) => String([2024, 2022, 2017, 2012, 2007, 2002].find((m) => m <= ano) ?? 2002); // antes de 2002: a de 2002
// eleições com resultado por bureau de vote (códigos que casam com os contornos do REU; scripts/franca/eleicoes.py)
const BUREAUX = new Set<string>(BUREAUX_FR);
const e = (ano: number, data: string, turno: 1 | 2 = 1): EleicaoSimples => {
  const slug = turno === 2 ? `${ano}-2t` : String(ano);
  return { slug, ano, data, turno, rotulo: turno === 2 ? '2º turno' : '1º turno', malha: MALHA(ano), locais: BUREAUX.has(slug) };
};
const leg = (ano: number, data: string, turno: 1 | 2 = 1): EleicaoSimples => {
  const slug = `leg-${ano}${turno === 2 ? '-2t' : ''}`;
  return { slug, ano, data, turno, rotulo: turno === 2 ? '2º turno' : '1º turno', malha: MALHA(ano), cargo: 'legislativas', locais: BUREAUX.has(slug) };
};
const eur = (ano: number, data: string): EleicaoSimples =>
  ({ slug: `eur-${ano}`, ano, data, turno: 1, rotulo: 'Turno único', malha: MALHA(ano), cargo: 'europeias', locais: BUREAUX.has(`eur-${ano}`) });

export const PAIS_FRANCA: PaisSimples = {
  id: 'franca', pasta: 'fr', nome: 'França', bandeira: '🇫🇷',
  eleicoes: [
    e(2022, '10/04/2022'), e(2022, '24/04/2022', 2), e(2017, '23/04/2017'), e(2017, '07/05/2017', 2),
    e(2012, '22/04/2012'), e(2012, '06/05/2012', 2), e(2007, '22/04/2007'), e(2007, '06/05/2007', 2),
    e(2002, '21/04/2002'), e(2002, '05/05/2002', 2),
    e(1995, '23/04/1995'), e(1995, '07/05/1995', 2), e(1988, '24/04/1988'), e(1988, '08/05/1988', 2),
    e(1981, '26/04/1981'), e(1981, '10/05/1981', 2), e(1974, '05/05/1974'), e(1974, '19/05/1974', 2),
    e(1969, '01/06/1969'), e(1969, '15/06/1969', 2), e(1965, '05/12/1965'), e(1965, '19/12/1965', 2),
    leg(2024, '30/06/2024'), leg(2024, '07/07/2024', 2), leg(2022, '12/06/2022'), leg(2022, '19/06/2022', 2),
    leg(2017, '11/06/2017'), leg(2017, '18/06/2017', 2), leg(2012, '10/06/2012'), leg(2012, '17/06/2012', 2),
    leg(2007, '10/06/2007'), leg(2007, '17/06/2007', 2), leg(2002, '09/06/2002'), leg(2002, '16/06/2002', 2),
    leg(1997, '25/05/1997'), leg(1997, '01/06/1997', 2), leg(1993, '21/03/1993'), leg(1993, '28/03/1993', 2),
    leg(1988, '05/06/1988'), leg(1988, '12/06/1988', 2),
    { slug: 'leg-1986', ano: 1986, data: '16/03/1986', turno: 1, rotulo: 'Turno único (proporcional)', malha: MALHA(1986), cargo: 'legislativas' },
    leg(1981, '14/06/1981'), leg(1981, '21/06/1981', 2), leg(1978, '12/03/1978'), leg(1978, '19/03/1978', 2),
    leg(1973, '04/03/1973'), leg(1973, '11/03/1973', 2), leg(1968, '23/06/1968'), leg(1968, '30/06/1968', 2),
    leg(1967, '05/03/1967'), leg(1967, '12/03/1967', 2), leg(1962, '18/11/1962'), leg(1962, '25/11/1962', 2),
    leg(1958, '23/11/1958'), leg(1958, '30/11/1958', 2),
    eur(2024, '09/06/2024'), eur(2019, '26/05/2019'), eur(2014, '25/05/2014'), eur(2009, '07/06/2009'), eur(2004, '13/06/2004'),
    eur(1999, '13/06/1999'),
  ],
  cargos: {
    presidente: { rotulo: 'Presidenciais', titulo: 'Presidente', marca: 'Presidente' },
    legislativas: { rotulo: 'Legislativas', titulo: 'Assemblée nationale (votos por nuance)', marca: 'Legislativas' },
    europeias: { rotulo: 'Europeias', titulo: 'Parlamento Europeu', marca: 'Europeias' },
  },
  padrao: '2022-2t',
  niveis: [
    { obj: 'n1', id: 'departamentos', rotulo: 'Departamentos', un: ['departamento', 'departamentos'] },
    { obj: 'n3', id: 'comunas', rotulo: 'Comunas', un: ['comuna', 'comunas'], fem: true },
    { obj: 'bai', id: 'bureaux', rotulo: 'Bureaux de vote', un: ['bureau de vote', 'bureaux de vote'] },
  ],
  n1: {
    '01': ['Ain', 'ain'],
    '02': ['Aisne', 'aisne'],
    '03': ['Allier', 'allier'],
    '04': ['Alpes-de-Haute-Provence', 'alpes-de-haute-provence'],
    '05': ['Hautes-Alpes', 'hautes-alpes'],
    '06': ['Alpes-Maritimes', 'alpes-maritimes'],
    '07': ['Ardèche', 'ardeche'],
    '08': ['Ardennes', 'ardennes'],
    '09': ['Ariège', 'ariege'],
    '10': ['Aube', 'aube'],
    '11': ['Aude', 'aude'],
    '12': ['Aveyron', 'aveyron'],
    '13': ['Bouches-du-Rhône', 'bouches-du-rhone'],
    '14': ['Calvados', 'calvados'],
    '15': ['Cantal', 'cantal'],
    '16': ['Charente', 'charente'],
    '17': ['Charente-Maritime', 'charente-maritime'],
    '18': ['Cher', 'cher'],
    '19': ['Corrèze', 'correze'],
    '21': ['Côte-d\'Or', 'cote-d-or'],
    '22': ['Côtes-d\'Armor', 'cotes-d-armor'],
    '23': ['Creuse', 'creuse'],
    '24': ['Dordogne', 'dordogne'],
    '25': ['Doubs', 'doubs'],
    '26': ['Drôme', 'drome'],
    '27': ['Eure', 'eure'],
    '28': ['Eure-et-Loir', 'eure-et-loir'],
    '29': ['Finistère', 'finistere'],
    '2A': ['Corse-du-Sud', 'corse-du-sud'],
    '2B': ['Haute-Corse', 'haute-corse'],
    '30': ['Gard', 'gard'],
    '31': ['Haute-Garonne', 'haute-garonne'],
    '32': ['Gers', 'gers'],
    '33': ['Gironde', 'gironde'],
    '34': ['Hérault', 'herault'],
    '35': ['Ille-et-Vilaine', 'ille-et-vilaine'],
    '36': ['Indre', 'indre'],
    '37': ['Indre-et-Loire', 'indre-et-loire'],
    '38': ['Isère', 'isere'],
    '39': ['Jura', 'jura'],
    '40': ['Landes', 'landes'],
    '41': ['Loir-et-Cher', 'loir-et-cher'],
    '42': ['Loire', 'loire'],
    '43': ['Haute-Loire', 'haute-loire'],
    '44': ['Loire-Atlantique', 'loire-atlantique'],
    '45': ['Loiret', 'loiret'],
    '46': ['Lot', 'lot'],
    '47': ['Lot-et-Garonne', 'lot-et-garonne'],
    '48': ['Lozère', 'lozere'],
    '49': ['Maine-et-Loire', 'maine-et-loire'],
    '50': ['Manche', 'manche'],
    '51': ['Marne', 'marne'],
    '52': ['Haute-Marne', 'haute-marne'],
    '53': ['Mayenne', 'mayenne'],
    '54': ['Meurthe-et-Moselle', 'meurthe-et-moselle'],
    '55': ['Meuse', 'meuse'],
    '56': ['Morbihan', 'morbihan'],
    '57': ['Moselle', 'moselle'],
    '58': ['Nièvre', 'nievre'],
    '59': ['Nord', 'nord'],
    '60': ['Oise', 'oise'],
    '61': ['Orne', 'orne'],
    '62': ['Pas-de-Calais', 'pas-de-calais'],
    '63': ['Puy-de-Dôme', 'puy-de-dome'],
    '64': ['Pyrénées-Atlantiques', 'pyrenees-atlantiques'],
    '65': ['Hautes-Pyrénées', 'hautes-pyrenees'],
    '66': ['Pyrénées-Orientales', 'pyrenees-orientales'],
    '67': ['Bas-Rhin', 'bas-rhin'],
    '68': ['Haut-Rhin', 'haut-rhin'],
    '69': ['Rhône', 'rhone'],
    '70': ['Haute-Saône', 'haute-saone'],
    '71': ['Saône-et-Loire', 'saone-et-loire'],
    '72': ['Sarthe', 'sarthe'],
    '73': ['Savoie', 'savoie'],
    '74': ['Haute-Savoie', 'haute-savoie'],
    '75': ['Paris', 'paris'],
    '76': ['Seine-Maritime', 'seine-maritime'],
    '77': ['Seine-et-Marne', 'seine-et-marne'],
    '78': ['Yvelines', 'yvelines'],
    '79': ['Deux-Sèvres', 'deux-sevres'],
    '80': ['Somme', 'somme'],
    '81': ['Tarn', 'tarn'],
    '82': ['Tarn-et-Garonne', 'tarn-et-garonne'],
    '83': ['Var', 'var'],
    '84': ['Vaucluse', 'vaucluse'],
    '85': ['Vendée', 'vendee'],
    '86': ['Vienne', 'vienne'],
    '87': ['Haute-Vienne', 'haute-vienne'],
    '88': ['Vosges', 'vosges'],
    '89': ['Yonne', 'yonne'],
    '90': ['Territoire de Belfort', 'territoire-de-belfort'],
    '91': ['Essonne', 'essonne'],
    '92': ['Hauts-de-Seine', 'hauts-de-seine'],
    '93': ['Seine-Saint-Denis', 'seine-saint-denis'],
    '94': ['Val-de-Marne', 'val-de-marne'],
    '95': ['Val-d\'Oise', 'val-d-oise'],
    'ZA': ['Guadeloupe', 'guadeloupe'],
    'ZB': ['Martinique', 'martinique'],
    'ZC': ['Guyane', 'guyane'],
    'ZD': ['La Réunion', 'la-reunion'],
    'ZM': ['Mayotte', 'mayotte'],
    'ZN': ['Nouvelle-Calédonie', 'nouvelle-caledonie'],
    'ZP': ['Polynésie française', 'polynesie-francaise'],
    'ZS': ['Saint-Pierre-et-Miquelon', 'saint-pierre-et-miquelon'],
    'ZW': ['Wallis-et-Futuna', 'wallis-et-futuna'],
    'ZX': ['Saint-Martin e Saint-Barthélemy', 'saint-martin-e-saint-barthelemy'],
    'ZZ': ['Franceses no exterior', 'franceses-no-exterior'],
  },
  baseTexto: 'Percentuais sobre os votos expressos (sem brancos e nulos), como na França.',
  fonte: 'Fonte: Ministère de l\'Intérieur, resultados por bureau de vote (data.gouv.fr, «Données des élections agrégées»), somados por comuna.',
  links: [['data.gouv.fr — Données des élections agrégées', 'https://www.data.gouv.fr/fr/datasets/donnees-des-elections-agregees/'], ['Ministère de l\'Intérieur — résultats', 'https://www.resultats-elections.interieur.gouv.fr/']],
  creditoMapa: 'Malha: comunas e departamentos de 2024 e comunas delegadas (IGN / Etalab, contours-administratifs); bureaux de vote: contornos do Etalab a partir do REU · Resultados: Ministère de l\'Intérieur',
  notas: (x) => [
    x.cargo === 'legislativas'
      ? 'Cada circunscrição tem os seus candidatos: os votos foram somados pela nuance política que o Ministério deu a cada um (a cor é da nuance, não do candidato).'
        + (x.turno === 2 ? ' No 2º turno só votam as circunscrições sem eleito no 1º, por isso o total nacional não é comparável ao do 1º turno.' : '')
      : x.cargo === 'europeias'
        ? ([2004, 2009, 2014].includes(x.ano) ? 'De 2004 a 2014 as listas eram por circunscrição regional: os votos foram somados pela nuance de cada lista.' : 'Listas nacionais; as com menos de 0,3% dos votos aparecem somadas em «Outras listas».')
        : '',
    x.ano < 1993 || (x.ano < 1995 && x.cargo !== 'legislativas')
      ? 'Por departamento: resultados por circunscrição do CDSP (Sciences Po, «Elections présidentielles 1965-2012» e «Elections législatives 1958-2012», data.gouv.fr) somados por departamento.'
        + (x.ano < 1968 ? ' Antes de 1968 Paris e os departamentos ao redor eram a Seine, e Essonne e Val-d\'Oise faziam parte da Seine-et-Oise: aparecem com o resultado do departamento de então.' : '')
        + (x.ano < 1976 ? ' A Córsega era um departamento só.' : '')
      : x.ano < 1999 ? 'Por comuna: arquivos do Ministère de l\'Intérieur (data.gouv.fr).' : '',
    x.ano < 2017 ? 'Até 2012 os brancos eram contados com os nulos. Comunas que se juntaram depois aparecem com o contorno da comuna delegada.' : 'O ultramar aparece em quadros ao lado da metrópole. O voto dos franceses no exterior entra no total, sem lugar no mapa.',
    x.locais ? 'Bureaux de vote (escolha um departamento): o resultado de cada bureau, desenhado com os contornos propostos pelo Etalab a partir dos endereços dos eleitores no Répertoire électoral unique (REU); bureaux cujo código mudou desde então ficam fora do mapa, mas contam na comuna.' : '',
  ].filter(Boolean).join(' '),
};
