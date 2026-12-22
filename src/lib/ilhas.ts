/** Ilhas distantes (ADR 0069): partes da malha longe do resto do mapa (Trindade em Vitória-ES, Fernando de Noronha em
 * Pernambuco…) afastam o enquadramento e deixam o mapa pequeno. Três modos:
 *   'aproximar' (padrão): a ilha que é uma unidade inteira (com resultado próprio, como Noronha) vem para perto, em cima
 *               do mapa; a que é só um pedaço de outra unidade (Trindade, de Vitória) some
 *   'ocultar': todas as partes distantes somem
 *   'real': como na malha original */
import type { Malha } from './dados';

export type ModoIlhas = 'aproximar' | 'ocultar' | 'real';
type BB = [number, number, number, number];
type Pos = number[];
interface Parte { f: string; p: number; bb: BB; area: number }

const bbDe = (anel: Pos[], c?: BB): BB => {
  const b: BB = c ? [...c] as BB : [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of anel) { if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; }
  return b;
};
const uniao = (a: BB | null, b: BB): BB => (a ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] : b);
const toca = (a: BB, b: BB, m = 0) => a[0] - m <= b[2] && b[0] <= a[2] + m && a[1] - m <= b[3] && b[1] <= a[3] + m;
const areaAnel = (r: Pos[]) => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); return Math.abs(s / 2); };
const poligonos = (g: GeoJSON.Geometry | null): Pos[][][] => (!g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);

export interface Ajuste { malha: Malha; fundo: GeoJSON.FeatureCollection | null; pontos: GeoJSON.FeatureCollection | null; mudou: boolean }

export function ajustarIlhas(malha: Malha, fundo: GeoJSON.FeatureCollection | null, pontos: GeoJSON.FeatureCollection | null, modo: ModoIlhas): Ajuste {
  const nada = { malha, fundo, pontos, mudou: false };
  if (modo === 'real') return nada;
  // partes das áreas (m) e do fundo (f: contorno da cidade ou da região, que pode ter ilhas sem nenhuma área por cima)
  const partes: Parte[] = [];
  const juntar = (fc: GeoJSON.FeatureCollection | null, t: string) => fc?.features.forEach((ft, f) => poligonos(ft.geometry).forEach((pol, p) => {
    if (pol[0]?.length) partes.push({ f: `${t}${f}`, p, bb: bbDe(pol[0]), area: areaAnel(pol[0]) });
  }));
  juntar(malha.municipios, 'm'); juntar(fundo, 'f');
  if (partes.length < 2) return nada;
  // núcleo: a maior parte e tudo o que encosta nela, com folga de 8% do tamanho do mapa inteiro
  let geral: BB | null = null;
  for (const x of partes) geral = uniao(geral, x.bb);
  const tamGeral = Math.max(geral![2] - geral![0], geral![3] - geral![1]) || 1;
  const m = tamGeral * 0.08;
  const maior = partes.reduce((a, b) => (b.area > a.area ? b : a));
  // continente: a maior parte e o que encosta nela quase colado (1%); depois, o que fica a até 8% dele, sem crescer de novo
  // (Noronha fica no mapa do Brasil, mas não puxa Trindade junto)
  let nucleo: BB = maior.bb;
  const dentro = new Set<Parte>([maior]);
  for (let mudou = true; mudou;) {
    mudou = false;
    for (const x of partes) if (!dentro.has(x) && toca(nucleo, x.bb, tamGeral * 0.01)) { dentro.add(x); nucleo = uniao(nucleo, x.bb); mudou = true; }
  }
  const continente = nucleo;
  for (const x of partes) if (!dentro.has(x) && toca(continente, x.bb, m)) { dentro.add(x); nucleo = uniao(nucleo, x.bb); }
  const tam = Math.max(nucleo[2] - nucleo[0], nucleo[3] - nucleo[1]) || 1;
  const areaNucleo = [...dentro].reduce((s, x) => s + x.area, 0);
  const longe = partes.filter((x) => !dentro.has(x));
  // divisas soltas longe do mapa (o contorno de uma ilha que não tem área nesta malha)
  const linhaLonge = (l: Pos[]) => !toca(continente, bbDe(l), m);
  const temLinhaLonge = malha.linhas.features.some((ft) => {
    const g = ft.geometry;
    const ls = !g ? [] : g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : g.type === 'Polygon' || g.type === 'MultiPolygon' ? poligonos(g).map((p) => p[0]) : [];
    return ls.some(linhaLonge);
  });
  if (!longe.length && !temLinhaLonge) return nada;
  // um pedaço grande longe do núcleo (outra metade do mapa) não é ilha
  if (longe.reduce((s, x) => s + x.area, 0) > areaNucleo * 0.5) return nada;
  // grupos de partes distantes próximas entre si
  const grupos: { partes: Parte[]; bb: BB }[] = [];
  for (const x of longe) {
    const g = grupos.find((g) => toca(g.bb, x.bb, m));
    if (g) { g.partes.push(x); g.bb = uniao(g.bb, x.bb); } else grupos.push({ partes: [x], bb: x.bb });
  }
  const partesPorF = new Map<string, number>();
  for (const x of partes) partesPorF.set(x.f, (partesPorF.get(x.f) ?? 0) + 1);
  // ação de cada grupo: mover (só unidades inteiras) ou esconder; destino: em cima do mapa, da direita para a esquerda
  const gap = tam * 0.03;
  let xDir = nucleo[2];
  const acoes = grupos.map((g) => {
    // só move o grupo feito de áreas inteiras com resultado (o fundo distante, sem área por cima, some)
    const inteiras = g.partes.some((x) => x.f[0] === 'm') && g.partes.every((x) => x.f[0] === 'f' || g.partes.filter((y) => y.f === x.f).length === partesPorF.get(x.f));
    if (modo === 'ocultar' || !inteiras) return { bb: g.bb, dx: 0, dy: 0, some: true };
    const w = g.bb[2] - g.bb[0];
    const x0 = xDir - w; xDir = x0 - gap;
    return { bb: g.bb, dx: x0 - g.bb[0], dy: nucleo![3] + gap - g.bb[1], some: false };
  });
  const eps = tam * 0.01;
  const acaoDe = (b: BB) => acoes.find((a) => b[0] >= a.bb[0] - eps && b[2] <= a.bb[2] + eps && b[1] >= a.bb[1] - eps && b[3] <= a.bb[3] + eps) ?? null;
  const mover = (r: Pos[], a: { dx: number; dy: number }) => r.map(([x, y, ...z]) => [x + a.dx, y + a.dy, ...z]);
  const ajPol = (pols: Pos[][][]) => {
    const r: Pos[][][] = [];
    for (const pol of pols) {
      const a = pol[0]?.length ? acaoDe(bbDe(pol[0])) : null;
      if (!a) { if (!linhaLonge(pol[0])) r.push(pol); } else if (!a.some) r.push(pol.map((anel) => mover(anel, a)));
    }
    return r;
  };
  const ajGeo = (g: GeoJSON.Geometry | null): GeoJSON.Geometry | null => {
    if (!g) return g;
    if (g.type === 'Polygon' || g.type === 'MultiPolygon') {
      const r = ajPol(poligonos(g));
      return r.length ? { type: 'MultiPolygon', coordinates: r } : null;
    }
    if (g.type === 'LineString' || g.type === 'MultiLineString') {
      const ls = g.type === 'LineString' ? [g.coordinates] : g.coordinates;
      const r: Pos[][] = [];
      for (const l of ls) { const a = acaoDe(bbDe(l)); if (!a) { if (!linhaLonge(l)) r.push(l); } else if (!a.some) r.push(mover(l, a)); }
      return r.length ? { type: 'MultiLineString', coordinates: r } : null;
    }
    if (g.type === 'Point') { const a = acaoDe(bbDe([g.coordinates])); return !a ? g : a.some ? null : { type: 'Point', coordinates: mover([g.coordinates], a)[0] }; }
    return g;
  };
  const ajFC = (fc: GeoJSON.FeatureCollection): GeoJSON.FeatureCollection => ({
    ...fc, features: fc.features.flatMap((ft) => { const g = ajGeo(ft.geometry); return g ? [{ ...ft, geometry: g }] : []; }),
  });
  const municipios = ajFC(malha.municipios);
  let bb: BB | null = null;
  for (const ft of [...municipios.features, ...(fundo ? ajFC(fundo).features : [])]) for (const pol of poligonos(ft.geometry)) if (pol[0]) bb = uniao(bb, bbDe(pol[0]));
  return {
    malha: { municipios, linhas: ajFC(malha.linhas), bbox: bb ?? malha.bbox },
    fundo: fundo ? ajFC(fundo) : null, pontos: pontos ? ajFC(pontos) : null, mudou: true,
  };
}
