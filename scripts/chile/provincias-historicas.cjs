// Província de 1937–1974 de cada comuna atual (pelo código CUT): mapeamento aproximado por província atual,
// com as poucas comunas que estavam noutra província (Constitución e Empedrado em Maule, Coelemu em Concepción,
// San Antonio em Santiago, Isla de Pascua em Valparaíso). Usado por mapshaper -each em pais.json.
const PORPROV = {
  '151': 'TA', '152': 'TA', '011': 'TA', '014': 'TA', '021': 'AN', '022': 'AN', '023': 'AN', '031': 'AT', '032': 'AT', '033': 'AT',
  '041': 'CO', '042': 'CO', '043': 'CO', '051': 'VA', '052': 'VA', '055': 'VA', '058': 'VA', '053': 'AC', '054': 'AC', '057': 'AC',
  '056': 'SA', '131': 'SA', '132': 'SA', '133': 'SA', '134': 'SA', '135': 'SA', '136': 'SA', '061': 'OH', '062': 'CG', '063': 'CG',
  '071': 'TL', '072': 'MA', '073': 'CU', '074': 'LI', '161': 'NU', '162': 'NU', '163': 'NU', '081': 'CC', '082': 'AR', '083': 'BB',
  '091': 'CA', '092': 'ML', '141': 'VL', '142': 'VL', '103': 'OS', '101': 'LL', '102': 'CH', '104': 'CH',
  '111': 'AY', '112': 'AY', '113': 'AY', '114': 'AY', '121': 'MG', '122': 'MG', '123': 'MG', '124': 'MG',
};
const COMUNA = { '07102': 'MA', '07104': 'MA', '16203': 'CC' };
module.exports = (id) => COMUNA[id] || PORPROV[id.slice(0, 3)];
