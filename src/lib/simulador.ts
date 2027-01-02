/**
 * Suposição eleitoral (ADR 0044, 0062): monta um cenário e "apura" área a área, no Brasil e nos outros países do site.
 *
 * Dois pontos de partida:
 * - eleição real: os votos de cada candidato em cada área (no Brasil, o arquivo nacional de Presidente do ano);
 * - do zero: candidatos inventados com um % nacional, espalhados pelo eleitorado real com uma variação local e com a
 *   geografia eleitoral: cada candidato tem um lado (esquerda … direita) e cada área uma inclinação, tirada de uma eleição
 *   de referência; um candidato de direita vai melhor onde a área vota mais à direita que o país, e vice-versa.
 * Por cima, os mesmos ajustes: pontos percentuais a mais ou a menos para um candidato no país, numa grande região ou num
 * estado; retirar candidatos, passando os votos a outro (coligação) ou repartindo entre os que ficam.
 * Tudo é calculado no navegador; o cenário cabe na URL (#c=...) para ser compartilhado.
 */
import { CODIGO_UF } from './resultados';
import { capitalDoEstado } from './capitais';

/** lado do candidato: −1 esquerda, −0,5 centro-esquerda, 0 centro, 0,5 centro-direita, 1 direita */
export const LADOS: [number, string][] = [[-1, 'Esquerda'], [-0.5, 'Centro-esquerda'], [0, 'Centro'], [0.5, 'Centro-direita'], [1, 'Direita']];
export interface CandSim {
  nome: string; partido: string; cor?: string;
  /** lado (LADOS); sem lado = centro */
  lado?: number;
  /** eleição real: candidato incluído à mão (político real ou próprio), com o % que recebe no país e, se quiser, por
   *  estado; os votos dele saem dos demais, na proporção que já tinham */
  incluido?: { pct: number; porUf?: Record<string, number> };
}
/** pp = pontos percentuais somados à fatia do candidato onde vale o alvo ('br', grande região 'NE'... ou UF 'sp') */
export interface AjusteSim { cand: number; alvo: string; pp: number }
/** candidato retirado: `para` recebe `pct`% dos votos dele; o resto vai para os demais na proporção que já tinham */
export interface RetiradaSim { cand: number; para: number | null; pct: number }
export interface Cenario {
  modo: 'real' | 'zero';
  /** eleição real: ano e turno do arquivo de Presidente */
  ano: number; turno: 1 | 2;
  cands: CandSim[];
  /** do zero: % nacional de cada candidato (soma livre; é normalizada) */
  base: number[];
  ajustes: AjusteSim[];
  retiradas: RetiradaSim[];
  /** do zero: variação local (0 a 1) e a semente do sorteio */
  ruido: number; semente: number;
  /** comparecimento (do zero) e brancos + nulos, em % */
  comparecimento: number; invalidos: number;
  /** Brasil: onde é a eleição — 'br' (o país inteiro) ou a sigla de um estado; sem cargo, um estado no modo do zero é
   *  Governador (links antigos) */
  ambito?: string;
  /** Brasil: o cargo (sem = Presidente, ou Governador no modo do zero com um estado) e o detalhe do mapa (ADR 0074) */
  cargo?: 'presidente' | 'governador' | 'senador' | 'prefeito';
  /** estados (o Brasil inteiro), municípios, zonas ou locais de votação de uma cidade (ADR 0152) */
  nivel?: 'municipios' | 'zonas' | 'estados' | 'locais';
  /** Prefeito e locais de votação: a cidade (IBGE); sem, a capital do estado */
  cidade?: string;
  /** país (id do site; sem = Brasil) e, fora do Brasil, a eleição real de partida (slug da base do país) */
  pais?: string; eleicao?: string;
  /** força da geografia eleitoral (0 a 1); sem = 0,5 */
  geografia?: number;
  /** 2º turno simulado (ADR 0130): os dois finalistas e, para cada eliminado, o % dos eleitores dele que vota em cada
   *  finalista (o resto vota branco, nulo ou não vai votar) */
  segundo?: SegundoSim;
}
export interface SegundoSim { a: number; b: number; transf: TransfSim[] }
export interface TransfSim { cand: number; a: number; b: number }

/** % padrão dos eleitores de um eliminado para cada finalista: mais para o do lado mais perto (geografia eleitoral) */
export function transfPadrao(c: Cenario, i: number, a: number, b: number): TransfSim {
  const l = (k: number) => c.cands[k]?.lado ?? 0;
  const da = Math.abs(l(i) - l(a)), db = Math.abs(l(i) - l(b));
  if (Math.abs(da - db) < 0.01) return { cand: i, a: 35, b: 35 };
  return da < db ? { cand: i, a: 55, b: 15 } : { cand: i, a: 15, b: 55 };
}

/** 2º turno: fatias dos dois finalistas na unidade e a parte dos válidos do 1º turno que continua válida */
export function aplicarSegundo(seg: SegundoSim, s: number[]): { s: number[]; fica: number } {
  let va = s[seg.a] ?? 0, vb = s[seg.b] ?? 0;
  s.forEach((x, i) => {
    if (i === seg.a || i === seg.b || !x) return;
    const t = seg.transf.find((q) => q.cand === i);
    const ta = Math.max(0, Math.min(100, t?.a ?? 0)), tb = Math.max(0, Math.min(100 - ta, t?.b ?? 0));
    va += x * ta / 100; vb += x * tb / 100;
  });
  const fica = va + vb;
  const r = new Array<number>(s.length).fill(0);
  if (fica > 0) { r[seg.a] = va / fica; r[seg.b] = vb / fica; }
  return { s: r, fica };
}

/** quanto a geografia mexe: com força 1, um candidato de direita numa área 20 pontos mais à direita que o país tem a
 *  fatia multiplicada por e^(5 × 0,2) ≈ 2,7 antes de ajustar o total do país ao % pedido */
const K_GEO = 5;

export const GRANDES_REGIOES: Record<string, { nome: string; d: string }> = {
  N: { nome: 'Norte', d: '1' }, NE: { nome: 'Nordeste', d: '2' }, SE: { nome: 'Sudeste', d: '3' }, S: { nome: 'Sul', d: '4' }, CO: { nome: 'Centro-Oeste', d: '5' },
};

/** unidade apurada: município (IBGE), zona eleitoral ("{ibge}-{zona}"), o exterior ("zz...") ou a área de outro país, com o eleitorado, os votos de partida,
 *  a região (estado, província…) e a inclinação (fatia da direita menos a do país, −0,5 a +0,5) */
export interface UnidadeSim { id: string; uf: string; eleitorado: number; comparecimento: number; validos: number; votos: number[]; incl?: number }

/** gerador pseudoaleatório com semente (mulberry32): o mesmo cenário dá sempre o mesmo mapa e a mesma ordem de apuração */
export function sorteio(semente: number) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const alvoVale = (alvo: string, u: UnidadeSim) =>
  alvo === 'br' || alvo === u.uf || (GRANDES_REGIOES[alvo] && /^\d{7}/.test(u.id) && u.id[0] === GRANDES_REGIOES[alvo].d);

/** fatias (0..1, soma 1) de cada candidato numa unidade, já com os ajustes e as retiradas */
export function fatias(c: Cenario, u: UnidadeSim, ruidoU: number[] | null, cal?: number[], bruto = false): number[] {
  const n = c.cands.length;
  const g = c.geografia ?? 0.5;
  const geo = (i: number) => Math.exp(K_GEO * g * (c.cands[i]?.lado ?? 0) * (u.incl ?? 0)) * (cal?.[i] ?? 1);
  let s: number[];
  if (c.modo === 'real') {
    const tot = u.votos.reduce((x, y) => x + y, 0);
    const reais = c.cands.filter((x) => !x.incluido).length;
    const base = u.votos.slice(0, reais).map((v) => (tot ? v / tot : 0));
    // incluídos à mão: a fatia do estado, se houver, senão a do país (juntos no máximo 95%)
    const inc = c.cands.map((x, i) => [x, i] as const).filter(([x]) => x.incluido)
      .map(([x, i]) => Math.max(0, x.incluido!.porUf?.[u.uf] ?? x.incluido!.pct) / 100 * (x.incluido!.porUf?.[u.uf] !== undefined ? 1 : geo(i)));
    const somaInc = inc.reduce((a, b) => a + b, 0);
    const f = somaInc > 0.95 ? 0.95 / somaInc : 1;
    const resto = 1 - somaInc * f;
    s = [...base.map((x) => x * resto), ...inc.map((x) => x * f)];
  } else {
    const soma = c.base.reduce((x, y) => x + Math.max(0, y), 0) || 1;
    s = c.base.map((b, i) => Math.max(0, b) / soma * (ruidoU ? ruidoU[i] : 1) * geo(i));
  }
  if (bruto) { const sm = s.reduce((x, y) => x + y, 0) || 1; return s.map((x) => x / sm); }
  for (const a of c.ajustes) if (a.cand < n && alvoVale(a.alvo, u)) s[a.cand] = Math.max(0, s[a.cand] + a.pp / 100);
  let soma = s.reduce((x, y) => x + y, 0) || 1;
  s = s.map((x) => x / soma);
  for (const r of c.retiradas) {
    const v = s[r.cand];
    if (!v) continue;
    s[r.cand] = 0;
    const direto = r.para !== null && r.para !== r.cand ? v * Math.min(100, Math.max(0, r.pct)) / 100 : 0;
    if (direto) s[r.para!] += direto;
    const resto = v - direto;
    const ficam = s.reduce((x, y, i) => x + (c.retiradas.some((q) => q.cand === i) ? 0 : y), 0);
    if (ficam > 0) s = s.map((x, i) => (c.retiradas.some((q) => q.cand === i) ? x : x + resto * x / ficam));
  }
  soma = s.reduce((x, y) => x + y, 0) || 1;
  return s.map((x) => x / soma);
}

export interface Projecao {
  /** votos de cada candidato em cada unidade (mesma ordem de `unidades`) */
  votos: number[][];
  validos: number[]; comparecimento: number[]; eleitorado: number[];
  /** momento (0..1) em que a primeira urna da unidade chega e em que a última chega */
  inicio: number[]; quando: number[];
}

/** parte (0..1) das urnas de uma unidade já apurada no momento t */
export const parteApurada = (p: Projecao, k: number, t: number) =>
  t >= p.quando[k] ? 1 : t <= p.inicio[k] ? 0 : (t - p.inicio[k]) / (p.quando[k] - p.inicio[k]);

export function projetar(c: Cenario, unidades: UnidadeSim[]): Projecao {
  const rnd = sorteio(c.semente || 1);
  const n = c.cands.length;
  const votos: number[][] = [], validos: number[] = [], comparecimento: number[] = [], eleitorado: number[] = [], inicio: number[] = [], quando: number[] = [];
  // variação local do modo do zero: cada candidato ganha um fator entre 1 − r e 1 + r, mais forte nas cidades pequenas
  const ruidos = unidades.map((u) => {
    const peso = Math.min(1, 4000 / Math.max(u.eleitorado, 1)) * 0.5 + 0.5;
    return c.modo === 'zero' ? Array.from({ length: n }, () => Math.max(0.05, 1 + (rnd() * 2 - 1) * c.ruido * 1.6 * peso)) : null;
  });
  const comps = unidades.map((u) => (c.modo === 'real' ? u.comparecimento : Math.round(u.eleitorado * c.comparecimento / 100)));
  const vals = unidades.map((u, k) => (c.modo === 'real' ? u.validos : Math.round(comps[k] * (1 - c.invalidos / 100))));
  // a geografia e a variação mudam o total do país: um fator por candidato traz de volta o % pedido (do zero, todos;
  // na eleição real, os incluídos à mão sem % por estado)
  const alvo: (number | null)[] = c.modo === 'zero'
    ? (() => { const sm = c.base.reduce((x, y) => x + Math.max(0, y), 0) || 1; return c.base.map((b) => Math.max(0, b) / sm); })()
    : c.cands.map((x) => (x.incluido && !Object.keys(x.incluido.porUf ?? {}).length ? x.incluido.pct / 100 : null));
  const cal = new Array<number>(n).fill(1);
  if (alvo.some((x) => x !== null && x > 0)) {
    for (let it = 0; it < 6; it++) {
      const tot = new Array<number>(n).fill(0); let tv = 0;
      unidades.forEach((u, k) => { const s = fatias(c, u, ruidos[k], cal, true); s.forEach((x, i) => { tot[i] += x * vals[k]; }); tv += vals[k]; });
      if (!tv) break;
      alvo.forEach((a, i) => { if (a !== null && tot[i] > 0) cal[i] *= a / (tot[i] / tv); });
    }
  }
  unidades.forEach((u, k) => {
    let s = fatias(c, u, ruidos[k], cal);
    const comp = comps[k];
    let val = vals[k];
    if (c.segundo && c.segundo.a !== c.segundo.b && c.segundo.a < n && c.segundo.b < n) {
      const r = aplicarSegundo(c.segundo, s);
      s = r.s; val = Math.round(val * r.fica);
    }
    comparecimento.push(comp);
    validos.push(val);
    eleitorado.push(u.eleitorado);
    votos.push(s.map((x) => Math.round(x * val)));
    // como numa apuração de verdade: as urnas chegam aos poucos, muitas no começo e cada vez menos no fim; a cidade
    // pequena (poucas urnas) aparece de uma vez num momento sorteado, a grande começa cedo e vai até o fim
    const tam = Math.min(1, Math.log10(Math.max(u.eleitorado, 10)) / 6.5); // 0 (vila) a 1 (São Paulo)
    const ini = Math.pow(rnd(), 1.7) * (0.75 - 0.55 * tam);
    const dur = 0.01 + 0.9 * Math.pow(tam, 3) * (0.6 + 0.4 * rnd());
    inicio.push(ini);
    quando.push(Math.min(1, ini + dur));
  });
  return { votos, validos, comparecimento, eleitorado, inicio, quando };
}

/** totais apurados até o momento t (0..1): parte das urnas de cada cidade, proporcional ao tempo dela */
export function apuradoAte(p: Projecao, t: number, n: number) {
  const votos = new Array<number>(n).fill(0);
  let validos = 0, comp = 0, feitas = 0, eleit = 0, eleitApurado = 0;
  for (let k = 0; k < p.votos.length; k++) {
    eleit += p.eleitorado[k];
    const f = parteApurada(p, k, t);
    if (f <= 0) continue;
    for (let i = 0; i < n; i++) votos[i] += p.votos[k][i] * f;
    validos += p.validos[k] * f;
    comp += p.comparecimento[k] * f;
    eleitApurado += p.eleitorado[k] * f;
    feitas += f >= 1 ? 1 : 0;
  }
  // "seções apuradas": parte do eleitorado cujas urnas já chegaram
  return { votos, validos, comparecimento: comp, cidadesFechadas: feitas, urnas: eleit ? eleitApurado / eleit : 0 };
}

/** cenário ↔ texto da URL (#c=...) */
export const cenarioParaTexto = (c: Cenario) => btoa(unescape(encodeURIComponent(JSON.stringify(c))));
export function textoParaCenario(s: string): Cenario | null {
  try {
    const c = JSON.parse(decodeURIComponent(escape(atob(s)))) as Cenario;
    return c && (c.modo === 'real' || c.modo === 'zero') && Array.isArray(c.cands) ? c : null;
  } catch { return null; }
}

export const UFS_SIGLA = Object.values(CODIGO_UF).sort();

/** Brasil: cargo, estado e detalhe do cenário (ADR 0074) */
export function escopoBR(c: Cenario) {
  const cargo = c.cargo ?? (c.modo === 'zero' && c.ambito && c.ambito !== 'br' ? 'governador' : 'presidente');
  const ambito = cargo === 'presidente' ? (c.ambito && c.ambito !== 'br' ? c.ambito : 'br') : c.ambito && c.ambito !== 'br' ? c.ambito : 'sp';
  // Brasil inteiro: por município ou por estado; Prefeito: zonas ou locais da cidade; os demais: municípios, zonas ou locais
  const nivel: 'municipios' | 'zonas' | 'estados' | 'locais' = ambito === 'br' ? (c.nivel === 'estados' ? 'estados' : 'municipios')
    : cargo === 'prefeito' ? (c.nivel === 'locais' ? 'locais' : 'zonas')
    : c.nivel === 'zonas' || c.nivel === 'locais' ? c.nivel : 'municipios';
  const cod = Object.entries(CODIGO_UF).find(([, u]) => u === ambito)?.[0];
  const cidade = cargo === 'prefeito' || nivel === 'locais' ? (c.cidade && cod && c.cidade.startsWith(cod) ? c.cidade : capitalDoEstado(ambito, c.ano) ?? (ambito === 'df' ? '5300108' : '')) : '';
  return { cargo, ambito, nivel, cidade };
}

/**
 * Inclinação de cada zona (a mesma regra da geografia eleitoral dos municípios): a fatia da direita na zona menos a do país,
 * no 2º turno de Presidente de 2022. A fatia do país sai dos próprios municípios do estado (fatia do município − inclinação
 * dele), para a zona e o município falarem a mesma língua.
 */
/** Inclinação de cada local de votação (ADR 0152): a mesma regra das zonas, com o 2º turno de Presidente de 2026 por local;
 *  `cidadeDe`: o município de cada local */
export function inclinacaoLocais(l2t: { cands: { partido: string }[]; mun: Record<string, { t: number[]; c: number[] }> }, cidadeDe: (id: string) => string | undefined, inclMun: Record<string, number>) {
  const d = l2t.cands.findIndex((c) => c.partido === 'PL');
  const r: Record<string, number> = {};
  if (d < 0) return r;
  let num = 0, den = 0;
  for (const [k, v] of Object.entries(l2t.mun)) {
    const ib = cidadeDe(k);
    if (ib && v.t[3] && inclMun[ib] !== undefined) { num += ((v.c[d] ?? 0) / v.t[3] - inclMun[ib]) * v.t[3]; den += v.t[3]; }
  }
  const pais = den ? num / den : 0.5;
  for (const [k, v] of Object.entries(l2t.mun)) if (v.t[3]) r[k] = Math.max(-0.5, Math.min(0.5, (v.c[d] ?? 0) / v.t[3] - pais));
  return r;
}

export function inclinacaoZonas(z2t: { cands: { partido: string }[]; mun: Record<string, { t: number[]; c: number[] }> }, inclMun: Record<string, number>) {
  const d = z2t.cands.findIndex((c) => c.partido === 'PL');
  const r: Record<string, number> = {};
  if (d < 0) return r;
  const porMun = new Map<string, [number, number]>();
  for (const [k, v] of Object.entries(z2t.mun)) {
    const ib = k.slice(0, 7), a = porMun.get(ib) ?? [0, 0];
    a[0] += v.c[d] ?? 0; a[1] += v.t[3] ?? 0;
    porMun.set(ib, a);
  }
  let num = 0, den = 0;
  for (const [ib, [dir, val]] of porMun) if (val && inclMun[ib] !== undefined) { num += (dir / val - inclMun[ib]) * val; den += val; }
  const pais = den ? num / den : 0.5;
  for (const [k, v] of Object.entries(z2t.mun)) if (v.t[3]) r[k] = Math.max(-0.5, Math.min(0.5, (v.c[d] ?? 0) / v.t[3] - pais));
  return r;
}
