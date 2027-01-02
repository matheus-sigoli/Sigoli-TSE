/**
 * Cálculo do que a tela mostra: totais do recorte, lista de concorrentes,
 * cor de cada município (modo vencedor ou modo calor) e legenda.
 * Funções puras — fáceis de testar e de memorizar.
 */
import { atribuirCores, chavePartido, corDaFaixa, NEUTRO, SEM_DADOS, type Faixas } from './cores';
import type { Arquivo, ArquivoResultado, ArquivoResumo, Municipio, Totais } from './dominio';

export const CODIGO_UF: Record<string, string> = {
  '11': 'ro', '12': 'ac', '13': 'am', '14': 'rr', '15': 'pa', '16': 'ap', '17': 'to', '21': 'ma',
  '22': 'pi', '23': 'ce', '24': 'rn', '25': 'pb', '26': 'pe', '27': 'al', '28': 'se', '29': 'ba',
  '31': 'mg', '32': 'es', '33': 'rj', '35': 'sp', '41': 'pr', '42': 'sc', '43': 'rs', '50': 'ms',
  '51': 'mt', '52': 'go', '53': 'df',
};
/** UF do município pelo código do IBGE; com o ano, a UF da época (o MS era do MT até 1978 e o TO de GO até 1988) */
export const ufDoIbge = (ibge: string, ano?: number) => {
  const uf = CODIGO_UF[ibge.slice(0, 2)];
  if (ano && uf === 'ms' && ano < 1979) return 'mt';
  if (ano && uf === 'to' && ano < 1988) return 'go'; // o Tocantins existe desde 5/10/1988 (1ª eleição: 15/11/1988)
  return uf;
};

/** Concorrente exibido no painel. */
export interface Linha {
  chave: string; // 'c:3' ou 'p:5'
  numero: string;
  nome: string;
  partido: string;
  votos: number;
  pct: number; // sobre válidos
  eleito?: boolean;
  segundoTurno?: boolean;
  vices?: { tipo: string; nome: string; partido: string }[];
  anulado?: string;
  impugnado?: string;
  coligacao?: string;
  composicao?: string;
  /** federação do partido (proporcional) */
  federacao?: string;
  /** eleição municipal, no estado: cidade do candidato (o % é sobre os válidos dela) */
  cidade?: string;
  faixas: Faixas;
  /** majoritário: posição do candidato entre os do mesmo partido na ordem das cores (1 = o mais votado do partido),
   *  para a cor escolhida valer só para ele (ex.: o 2º do PL no Senado) */
  ordemPartido?: number;
}

export type Foco = { tipo: 'c' | 'p'; idx: number } | null;

export interface Recorte {
  /** abrangência da tela */
  abr: string;
  /** municípios (chaves do arquivo) que compõem o recorte; null = abrangência inteira */
  municipios: Set<string> | null;
  /** ano da eleição (a UF de cada município é a da época) */
  ano?: number;
}

export interface Visao {
  tipo: 'maj' | 'prop' | 'resumo';
  totais: Totais;
  candidatos: Linha[];
  partidos: Linha[];
  /** chave do município (ou país, no exterior) → cor */
  cores: Map<string, string>;
  /** faixas usadas na legenda */
  legenda: { rotulo: string; faixas: Faixas }[];
  /** estado só com o total (sem municípios): a cor do vencedor para o estado inteiro (ADR 0087) */
  corEstado?: string;
  eleitosPorUf?: ArquivoResumo['eleitos'];
  partidosResumo?: string[];
  /** eleição municipal (Brasil): prefeitos ou vereadores eleitos por partido */
  bancadas?: [string, number][];
  /** quem venceu cada unidade da tela com voto (chave da linha: c:i ou p:i; 'empate'), para o contador de vitórias (ADR 0024) */
  vencedores?: Map<string, string>;
  /** mapa parcial (ADR 0121): unidades em que a fonte só traz as porcentagens ou só o vencedor */
  /** comDegrade: há também municípios com votos (degradê); aí o aviso é só o da votação localizada parcial (ADR 0153) */
  parciais?: { pct: number; v: number; soVencedor: Set<string>; comDegrade?: boolean };
}

const zero = (): Totais => [0, 0, 0, 0, 0, 0];
const somaT = (a: Totais, b: Totais) => { for (let i = 0; i < 6; i++) a[i] += b[i]; };

/** Municípios do arquivo que pertencem à abrangência da tela. */
export function chavesDaAbrangencia(arq: ArquivoResultado, abr: string, ano?: number): string[] {
  const todas = Object.keys(arq.mun);
  // arquivo de uma cidade (eleição municipal): zonas, bairros e locais dela (os locais têm o código do TSE)
  if (abr === 'br' || abr === 'exterior' || arq.abr === abr || (!!arq.uf && arq.uf === abr)) return todas;
  // vários estados juntos ("sp+rj")
  if (abr.includes('+')) { const ufs = new Set(abr.split('+')); return todas.filter((k) => ufs.has(ufDoIbge(k, ano)) || !/^\d{7}$/.test(k)); }
  return todas.filter((k) => ufDoIbge(k, ano) === abr);
}

export function calcularVisao(
  arq: Arquivo,
  recorte: Recorte,
  opcoes: {
    daltonico: boolean; foco: Foco; municipios?: Municipio[];
    /** com foco: pinta só onde o concorrente venceu (no degradê dele); o resto fica cinza */
    focoSoVitorias?: boolean;
    /** totais do arquivo que o mapa do estado usa (mesma lista de candidatos): define a ordem das cores */
    totalCores?: { c: number[]; p: number[]; pintam?: { c: number[]; p: number[] } };
    /** só o vencedor (ADR 0129): cada unidade com a cor cheia do vencedor, sem o degradê da porcentagem */
    soVencedor?: boolean;
  },
): Visao {
  if (arq.resumo) return visaoResumo(arq, recorte, opcoes.daltonico, opcoes.soVencedor);
  return visaoCompleta(arq, recorte, opcoes);
}

function visaoCompleta(
  arq: ArquivoResultado,
  recorte: Recorte,
  { daltonico, foco, municipios, totalCores, focoSoVitorias, soVencedor }: { daltonico: boolean; foco: Foco; municipios?: Municipio[]; focoSoVitorias?: boolean; soVencedor?: boolean; totalCores?: { c: number[]; p: number[]; pintam?: { c: number[]; p: number[] } } },
): Visao {
  const prop = arq.tipo === 'prop';
  const chavesTela = chavesDaAbrangencia(arq, recorte.abr, recorte.ano);
  const chavesRecorte = recorte.municipios ? chavesTela.filter((k) => recorte.municipios!.has(k)) : chavesTela;
  const usaTotalOficial = !recorte.municipios && (arq.abr === recorte.abr || (recorte.abr === 'exterior' && arq.abr === 'zz') || (!!arq.uf && arq.uf === recorte.abr));
  // eleição municipal, arquivo do estado: cada candidato disputa só a sua cidade (o % é sobre os válidos dela)
  const porCidade = !!arq.municipal && !arq.uf;
  const nomeCidade = porCidade && municipios ? new Map(municipios.map((m) => [m.ibge, m.nome])) : null;

  // ---- somas do recorte
  let totais: Totais;
  let votosC: number[];
  let votosP: number[];
  if (usaTotalOficial) {
    totais = [...arq.total.t] as Totais;
    votosC = arq.total.c;
    votosP = arq.total.p;
  } else {
    totais = zero();
    votosC = new Array(arq.cands.length).fill(0);
    votosP = new Array(arq.partidos.length).fill(0);
    for (const k of chavesRecorte) {
      const r = arq.mun[k];
      if (!r || r.q) continue; // mapa parcial: só porcentagem ou só o vencedor, sem votos para somar (ADR 0121)
      somaT(totais, r.t);
      if (prop) {
        for (let i = 0; i < r.c.length; i += 2) votosC[r.c[i]] += r.c[i + 1];
        r.p?.forEach((v, i) => (votosP[i] += v));
      } else r.c.forEach((v, i) => (votosC[i] += v));
    }
  }
  const validos = totais[3] || 1;

  // ---- ordem da lista: votos no recorte
  const ordemC = arq.cands.map((_, i) => i).sort((a, b) => votosC[b] - votosC[a]);
  const ordemP = arq.partidos.map((_, i) => i).sort((a, b) => votosP[b] - votosP[a]);
  // ---- cores: pela ordem no arquivo inteiro (estado ou país), para cada candidato manter a mesma cor
  // em qualquer cidade, zona, bairro ou local. Majoritário por candidato (cor do partido), proporcional por partido.
  const tc = totalCores && totalCores.c.length === arq.cands.length && totalCores.p.length === arq.partidos.length ? totalCores : arq.total;
  // só quem pinta o mapa em algum nível disputa cor (ADR 0014); arquivo antigo sem a lista: todos disputam
  const pintam = tc === arq.total ? arq.pintam : totalCores?.pintam;
  const pintaC = pintam ? new Set(pintam.c) : null;
  const pintaP = pintam ? new Set(pintam.p) : null;
  const corOrdemC = arq.cands.map((_, i) => i).sort((a, b) => (tc.c[b] ?? 0) - (tc.c[a] ?? 0));
  const corOrdemP = arq.partidos.map((_, i) => i).sort((a, b) => (tc.p[b] ?? 0) - (tc.p[a] ?? 0));
  const coresC: Faixas[] = new Array(arq.cands.length);
  const coresP: Faixas[] = new Array(arq.partidos.length);
  if (prop) {
    atribuirCores(corOrdemP.map((i) => arq.partidos[i].sg), daltonico, pintaP ? corOrdemP.map((i) => pintaP.has(i)) : undefined).forEach((f, k) => (coresP[corOrdemP[k]] = f));
    // candidato herda a cor do partido
    const porSigla = new Map(arq.partidos.map((p, i) => [p.sg, coresP[i]]));
    arq.cands.forEach((c, i) => (coresC[i] = porSigla.get(c.partido) ?? NEUTRO));
  } else {
    atribuirCores(corOrdemC.map((i) => arq.cands[i].cor ?? arq.cands[i].partido), daltonico, pintaC ? corOrdemC.map((i) => pintaC.has(i)) : undefined).forEach((f, k) => (coresC[corOrdemC[k]] = f));
  }
  // posição de cada candidato dentro do partido, na mesma ordem usada pelas cores
  const ordemNoPartido = new Array<number>(arq.cands.length);
  if (!prop) {
    const vistos = new Map<string, number>();
    for (const i of corOrdemC) {
      const k = chavePartido(arq.cands[i].partido);
      const n = (vistos.get(k) ?? 0) + 1;
      vistos.set(k, n); ordemNoPartido[i] = n;
    }
  }

  const candidatos: Linha[] = ordemC
    .filter((i) => votosC[i] > 0 || !prop)
    .map((i) => {
      const c = arq.cands[i];
      return {
        chave: `c:${i}`, numero: c.n, nome: c.nome, partido: c.partido, votos: votosC[i],
        pct: porCidade && c.mun ? votosC[i] / (arq.mun[c.mun]?.t[3] || validos) : votosC[i] / validos,
        ...(porCidade && c.mun && !(recorte.municipios?.size === 1) ? { cidade: nomeCidade?.get(c.mun) ?? c.mun } : {}),
        eleito: c.eleito, segundoTurno: /2º turno/i.test(c.situacao), vices: c.vices, anulado: c.anulado, impugnado: c.impugnado, coligacao: c.col, composicao: c.comp, faixas: coresC[i],
        ...(ordemNoPartido[i] > 1 ? { ordemPartido: ordemNoPartido[i] } : {}),
      };
    });
  const partidos: Linha[] = prop
    ? ordemP.filter((i) => votosP[i] > 0).map((i) => {
        const p = arq.partidos[i];
        return { chave: `p:${i}`, numero: p.n, nome: p.sg, partido: p.sg, federacao: p.fed, votos: votosP[i], pct: votosP[i] / validos, faixas: coresP[i] };
      })
    : [];

  // ---- cor de cada município da tela
  const cores = new Map<string, string>();
  /** o concorrente em foco é o mais votado da unidade? (empate conta como vitória; votos anulados não vencem) */
  const venceu = (r: (typeof arq.mun)[string], f: NonNullable<Foco>, votos: number) => {
    if (f.tipo === 'p') return (r.p ?? []).every((x) => x <= votos);
    if (prop) { for (let i = 1; i < r.c.length; i += 2) if (r.c[i] > votos) return false; return true; }
    return r.c.every((x, i) => x <= votos || !!arq.cands[i]?.anulado);
  };
  const corDe = (r: (typeof arq.mun)[string]) => {
    const v = r.t[3];
    if (!v) return SEM_DADOS;
    if (r.q === 'v') {
      // só o vencedor: a cor-base dele (ou a faixa que a fonte dá); com foco, só onde ele venceu
      const iv = r.c.findIndex((x) => x > 0);
      if (iv < 0) return SEM_DADOS;
      if (foco && (foco.tipo !== 'c' || foco.idx !== iv)) return foco.tipo === 'c' && focoSoVitorias ? NEUTRO['30'] : NEUTRO['10'];
      return r.f && !soVencedor ? corDaFaixa(coresC[iv], r.f / 100) : coresC[iv]['50'];
    }
    if (foco) {
      const votos = foco.tipo === 'p'
        ? (r.p?.[foco.idx] ?? 0)
        : prop ? votosEsparso(r.c, foco.idx) : r.c[foco.idx];
      const faixas = foco.tipo === 'p' ? coresP[foco.idx] : coresC[foco.idx];
      // onde outro venceu: cinza médio, que não se confunde com os tons claros do degradê
      if ((focoSoVitorias || soVencedor) && !(votos > 0 && venceu(r, foco, votos))) return NEUTRO['30'];
      if (soVencedor) return faixas['50'];
      return votos > 0 ? corDaFaixa(faixas, votos / v) : NEUTRO['10'];
    }
    const lista = prop ? r.p! : r.c;
    let idx = -1, max = 0;
    for (let i = 0; i < lista.length; i++) {
      if (!prop && arq.cands[i]?.anulado) continue; // votos anulados não vencem
      if (lista[i] > max) { max = lista[i]; idx = i; }
    }
    if (idx < 0) return SEM_DADOS;
    if (soVencedor) return (prop ? coresP[idx] : coresC[idx])['50'];
    return corDaFaixa(prop ? coresP[idx] : coresC[idx], max / v);
  };

  // vencedor de cada unidade, sem olhar o foco (majoritário: candidato; proporcional: partido). Na eleição municipal do
  // estado inteiro cada cidade tem a sua disputa: sem contador
  const vencedores = new Map<string, string>();
  if (!porCidade && recorte.abr !== 'exterior') {
    for (const k of chavesTela) {
      const r = arq.mun[k];
      if (!r?.t[3]) continue;
      const lista = prop ? r.p : r.c;
      if (!lista) continue;
      let idx = -1, max = 0, empate = false;
      for (let i = 0; i < lista.length; i++) {
        if (!prop && arq.cands[i]?.anulado) continue;
        if (lista[i] > max) { max = lista[i]; idx = i; empate = false; } else if (lista[i] === max && max > 0) empate = true;
      }
      if (idx >= 0) vencedores.set(k, empate ? 'empate' : `${prop ? 'p' : 'c'}:${idx}`);
    }
  }

  if (recorte.abr === 'exterior' && municipios) {
    // agrega cidades por país (código ISO numérico da malha mundial)
    const porPais = new Map<string, (typeof arq.mun)[string]>();
    const paisDe = new Map(municipios.filter((m) => m.uf === 'zz').map((m) => [m.tse, m.paisNum!]));
    for (const k of chavesTela) {
      const pais = paisDe.get(k);
      const r = arq.mun[k];
      if (!pais || !r) continue;
      const acc = porPais.get(pais) ?? { t: zero(), c: new Array(r.c.length).fill(0) };
      somaT(acc.t, r.t);
      r.c.forEach((x, i) => (acc.c[i] += x));
      porPais.set(pais, acc);
    }
    for (const [pais, r] of porPais) cores.set(pais, corDe(r));
  } else {
    for (const k of chavesTela) cores.set(k, corDe(arq.mun[k]));
  }

  const lideres = (prop ? partidos : candidatos).slice(0, prop ? 6 : 4);
  // mapa parcial (ADR 0121)
  let parciais: Visao['parciais'];
  for (const k of chavesTela) {
    const q = arq.mun[k]?.q;
    if (!q) continue;
    parciais ??= { pct: 0, v: 0, soVencedor: new Set() };
    if (q === 'pct') parciais.pct++; else { parciais.v++; if (!arq.mun[k].f) parciais.soVencedor.add(k); }
  }
  if (parciais) parciais.comDegrade = chavesTela.some((k) => arq.mun[k] && !arq.mun[k].q && arq.mun[k].t[3] > 0);
  return {
    parciais,
    tipo: arq.tipo,
    totais,
    candidatos,
    partidos,
    cores,
    legenda: lideres.map((l) => ({ rotulo: prop || l.nome === l.partido ? l.partido : `${l.nome} (${l.partido})`, faixas: l.faixas })),
    vencedores,
    // estado só com o total (sem municípios; ex.: Wikipedia, ADR 0087): o mapa pinta o estado inteiro com o vencedor
    corEstado: recorte.abr !== 'br' && !Object.keys(arq.mun).length && arq.total.c?.some((x) => x > 0) ? corDe(arq.total) : undefined,
  };
}

function votosEsparso(c: number[], idx: number) {
  for (let i = 0; i < c.length; i += 2) if (c[i] === idx) return c[i + 1];
  return 0;
}

function visaoResumo(arq: ArquivoResumo, recorte: Recorte, daltonico: boolean, soVencedor = false): Visao {
  // ordena partidos pela quantidade de municípios vencidos
  const vitorias = new Array(arq.partidos.length).fill(0);
  for (const m of Object.values(arq.mun)) vitorias[m[0]]++;
  const ordem = arq.partidos.map((_, i) => i).sort((a, b) => vitorias[b] - vitorias[a]);
  const faixas: Faixas[] = new Array(arq.partidos.length);
  atribuirCores(ordem.map((i) => arq.partidos[i]), daltonico, ordem.map((i) => vitorias[i] > 0)).forEach((f, k) => (faixas[ordem[k]] = f));
  const cores = new Map<string, string>();
  for (const [ibge, [p, pct]] of Object.entries(arq.mun)) {
    if (recorte.municipios && !recorte.municipios.has(ibge)) continue;
    // mapa parcial (ADR 0121): negativo = só o vencedor (-1) ou a faixa dele (-50 = 50% a 59%)
    cores.set(ibge, soVencedor ? faixas[p]['50'] : pct < 0 ? (pct === -1 ? faixas[p]['50'] : corDaFaixa(faixas[p], -pct / 100)) : corDaFaixa(faixas[p], pct / 1000));
  }
  return {
    tipo: 'resumo',
    totais: arq.total.t,
    candidatos: [],
    partidos: ordem.filter((i) => vitorias[i] > 0).map((i) => ({
      chave: `p:${i}`, numero: '', nome: arq.partidos[i], partido: arq.partidos[i], votos: vitorias[i], pct: vitorias[i] / Math.max(1, Object.keys(arq.mun).length), faixas: faixas[i],
    })),
    cores,
    legenda: ordem.slice(0, 6).map((i) => ({ rotulo: arq.partidos[i], faixas: faixas[i] })),
    eleitosPorUf: arq.eleitos,
    partidosResumo: arq.partidos,
    bancadas: arq.bancadas,
  };
}

/** Bancada eleita por partido (soma dos eleitos de todas as UFs). */
export function bancada(eleitos: ArquivoResumo['eleitos']) {
  const cont = new Map<string, number>();
  for (const lista of Object.values(eleitos)) for (const e of lista) if (e.eleito) cont.set(e.partido, (cont.get(e.partido) ?? 0) + 1);
  return [...cont.entries()].sort((a, b) => b[1] - a[1]);
}

/**
 * Áreas do Atlas que reúnem mais de um local de votação (ADR 0012): soma os locais incluídos na área
 * e tira os incluídos do arquivo, para o total da cidade não contar duas vezes.
 */
export function agruparLocais(arq: ArquivoResultado, grupos: Map<string, string[]>): ArquivoResultado {
  if (!grupos.size) return arq;
  const mun = { ...arq.mun };
  for (const [area, membros] of grupos) {
    const base = mun[area];
    const regs = [base, ...membros.map((m) => mun[m])].filter(Boolean);
    if (!regs.length) continue;
    const t = [0, 0, 0, 0, 0, 0] as Totais;
    const c = new Array(regs[0].c.length).fill(0);
    const p = regs[0].p ? new Array(regs[0].p.length).fill(0) : undefined;
    for (const r of regs) {
      r.t.forEach((v, i) => (t[i] += v));
      if (arq.tipo !== 'prop') r.c.forEach((v, i) => (c[i] += v));
      r.p?.forEach((v, i) => (p![i] += v));
    }
    mun[area] = { t, c: arq.tipo === 'prop' ? [] : c, ...(p ? { p } : {}) };
    for (const m of membros) delete mun[m];
  }
  return { ...arq, mun };
}
