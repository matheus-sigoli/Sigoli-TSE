'use client';
/**
 * Suposição eleitoral (ADR 0044, 0062): o país e o cenário à esquerda (eleição de partida, candidatos — os da eleição,
 * políticos reais ou próprios incluídos à mão, cada um com o seu lado —, geografia eleitoral, ajustes por região,
 * coligações), o mapa no meio pintando as áreas conforme a apuração avança, e o placar à direita.
 * Motor em lib/simulador.ts; a base de cada país (áreas, eleitorado, inclinação e eleições) em /data/suposicao/.
 */
import { pastaLogo } from '@/lib/logos';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Alcas, useLarguras } from './Colunas';
import Carregando from './Carregando';
import type { DadosSlide } from './GeradorSlide';
import { atribuirCores, corDaFaixa, gerarFaixas, NEUTRO, SEM_DADOS, TRACO_FINO, textoSobre, type Faixas } from '@/lib/cores';
import { toGeoJSON, type Topology } from '@/lib/topojson';
import { buscar, buscarLocais, buscarMalha, buscarMalhaCidade, buscarMalhaEstados, buscarMalhaZonas, urlResultado, useArquivo, type Malha } from '@/lib/dados';
import { completarZonas } from '@/lib/zonasCheias';
import { nomeAbrangencia, type ArquivoResultado, type Municipio } from '@/lib/dominio';
import { ELEICOES, soEstados, temCargo } from '@/lib/anos';
import { pct, titulo, votos } from '@/lib/formato';
import { ufDoIbge } from '@/lib/resultados';
import paleta from '@config/paleta-partidos.json';
import {
  GRANDES_REGIOES, LADOS, UFS_SIGLA, apuradoAte, cenarioParaTexto, escopoBR, inclinacaoLocais, inclinacaoZonas, parteApurada, projetar, textoParaCenario,
  type AjusteSim, type Cenario, type RetiradaSim, type UnidadeSim, transfPadrao,
} from '@/lib/simulador';

const Mapa = dynamic(() => import('./Mapa'), { ssr: false, loading: () => <div className="mapa-canvas" /> });
const GeradorSlide = dynamic(() => import('./GeradorSlide'), { ssr: false });

/** partido escolhível para um candidato: sigla, rótulo na lista, cor e lado (ADR 0075) */
interface ItemLegenda { sigla: string; rotulo: string; cor?: string; lado?: number }
/** código do país das logos (public/logos) de cada país da suposição */
const LOGOS_PAIS: Record<string, string> = {
  brasil: 'br', espanha: 'es', argentina: 'ar', eua: 'us', portugal: 'pt', mexico: 'mx', chile: 'cl', peru: 'pe', uruguai: 'uy', franca: 'fr',
  colombia: 'co', bolivia: 'bo', paraguai: 'py', costarica: 'cr', alemanha: 'de', japao: 'jp', reinounido: 'uk',
};
/** quem vence: turno único (ou já no 2º turno) leva o mais votado; senão, as regras do país para evitar o 2º turno */
function decidir(regra: string, segundoTurno: boolean, p1: number, p2: number, n: number) {
  return segundoTurno || regra === 'unico' || regra === 'lista' || n < 2
    || (regra === 'maioria' && p1 > 0.5) || (regra === 'ar' && (p1 >= 0.45 || (p1 >= 0.4 && p1 - p2 >= 0.1)))
    || (regra === 'bo' && (p1 > 0.5 || (p1 >= 0.4 && p1 - p2 >= 0.1))) || (regra === 'cr' && p1 >= 0.4);
}

type CargoSim = 'presidente' | 'governador' | 'senador' | 'prefeito';
const CARGOS_SIM: [CargoSim, string][] = [['presidente', 'Presidente'], ['governador', 'Governador'], ['senador', 'Senador'], ['prefeito', 'Prefeito']];
const nomeCargo = (c: CargoSim) => CARGOS_SIM.find((x) => x[0] === c)?.[1] ?? c;
/** eleições reais por cargo (as com resultado por município no site) */
const anosDo = (cargo: CargoSim) => ELEICOES.filter((e) => e.disponivel && temCargo(e.ano, cargo) && !soEstados(e.ano, cargo) && e.ano >= (cargo === 'presidente' ? 1989 : 1982)).map((e) => e.ano).sort((a, b) => b - a);
// Prefeito (ADR 0152): os anos com o arquivo de cada cidade (zonas e locais de votação)
const ANOS_CARGO: Record<CargoSim, number[]> = { presidente: anosDo('presidente'), governador: anosDo('governador'), senador: anosDo('senador'), prefeito: [2024, 2020, 2016, 2012, 2008, 2004, 2000] };
const ANOS_REAIS = ANOS_CARGO.presidente;
const VELOCIDADES: [number, string][] = [[20, '20 segundos'], [60, '1 minuto'], [180, '3 minutos'], [600, '10 minutos']];
/** partidos pré-definidos (sigla, número e cor da paleta do site): os atuais primeiro, depois os extintos */
const PARTIDOS = (paleta.partidos as { sigla: string; numero: number | null; nome: string; principal: Record<string, string> }[])
  .filter((x) => x.numero !== null).map((x) => ({ sigla: x.sigla, numero: x.numero as number, nome: x.nome, cor: x.principal['50'] }));
const ATUAIS = 30;
/** lado padrão dos partidos brasileiros no modo do zero (aproximado; cada candidato pode mudar) */
const LADO_BR: Record<string, number> = {
  PT: -1, PSOL: -1, PCDOB: -1, 'PC DO B': -1, PCB: -1, PSTU: -1, PCO: -1, UP: -1, REDE: -1,
  PDT: -0.5, PSB: -0.5, PV: -0.5, SOLIDARIEDADE: -0.5,
  UNIAO: 0.5, 'UNIÃO': 0.5, PP: 0.5, REPUBLICANOS: 0.5, PSDB: 0.5, CIDADANIA: 0, PSD: 0, MDB: 0, PODE: 0, PODEMOS: 0, AVANTE: 0, AGIR: 0.5, MOBILIZA: 0.5,
  PL: 1, NOVO: 1, PRTB: 1, DC: 1, DEMOCRATA: 1, MISSAO: 1, 'MISSÃO': 1, PSL: 1, PTB: 1, PATRIOTA: 1,
};
const ladoBR = (partido: string) => LADO_BR[partido.toUpperCase()] ?? 0;

/** outros países: a base gravada por scripts/suposicao/montar.ts */
interface CandBase { n: string; s: string; cor?: string; lado: number }
interface BaseSim {
  pais: string; nome: string; geo: { arq: string; obj: string; linhas: string };
  regioes: Record<string, string>; rotuloRegiao: [string, string]; unidade: [string, string];
  regra: 'maioria' | 'ar' | 'bo' | 'cr' | 'unico' | 'lista';
  ref: string; eleitoradoDe: string; temEleitorado: boolean;
  unidades: [string, string, number, number][]; nomes: Record<string, string>;
  eleicoes: { slug: string; rotulo: string; cands: CandBase[]; v: number[][] }[];
}
const PAISES_SIM: [string, string, string][] = [
  ['brasil', 'Brasil', '🇧🇷'], ['espanha', 'Espanha', '🇪🇸'], ['argentina', 'Argentina', '🇦🇷'], ['eua', 'EUA', '🇺🇸'], ['portugal', 'Portugal', '🇵🇹'],
  ['mexico', 'México', '🇲🇽'], ['chile', 'Chile', '🇨🇱'], ['peru', 'Peru', '🇵🇪'], ['uruguai', 'Uruguai', '🇺🇾'], ['franca', 'França', '🇫🇷'],
  ['colombia', 'Colômbia', '🇨🇴'], ['bolivia', 'Bolívia', '🇧🇴'], ['paraguai', 'Paraguai', '🇵🇾'], ['costarica', 'Costa Rica', '🇨🇷'], ['alemanha', 'Alemanha', '🇩🇪'],
  ['japao', 'Japão', '🇯🇵'], ['reinounido', 'Reino Unido', '🇬🇧'],
];
const bases = new Map<string, Promise<BaseSim>>();
const buscarBase = (pais: string) => { let p = bases.get(pais); if (!p) { p = buscar<BaseSim>(`/data/suposicao/${pais}.json`); p.catch(() => bases.delete(pais)); bases.set(pais, p); } return p; };
const buscarMalhaBase = (b: BaseSim): Promise<Malha> => buscar<Topology>(b.geo.arq).then((t) => ({
  municipios: toGeoJSON(t, b.geo.obj), linhas: t.objects[b.geo.linhas] ? toGeoJSON(t, b.geo.linhas) : { type: 'FeatureCollection', features: [] }, bbox: t.bbox as [number, number, number, number],
}));
const unidadesDaBase = (b: BaseSim, slug: string | undefined): UnidadeSim[] => {
  const e = b.eleicoes.find((x) => x.slug === slug) ?? b.eleicoes[b.eleicoes.length - 1];
  return b.unidades.map(([id, reg, el, incl], k) => {
    const v = e.v[k] ?? [0, 0];
    return { id, uf: reg, eleitorado: el, incl, comparecimento: v[0], validos: v[1], votos: v.slice(2) };
  });
};

const CENARIO_ZERO: Cenario = {
  modo: 'zero', ano: 2022, turno: 1,
  cands: [{ nome: 'Candidata A', partido: 'A', cor: '#c0392b', lado: -1 }, { nome: 'Candidato B', partido: 'B', cor: '#2a63c9', lado: 1 }, { nome: 'Candidata C', partido: 'C', cor: '#e6a700', lado: 0 }],
  base: [42, 40, 18], ajustes: [], retiradas: [], ruido: 0.35, semente: 7, comparecimento: 79, invalidos: 4, geografia: 0.5,
};
const cenarioReal = (ano: number, turno: 1 | 2): Cenario => ({ ...CENARIO_ZERO, modo: 'real', ano, turno, cands: [], base: [], ajustes: [], retiradas: [] });
// EUA: o arquivo não tem o eleitorado, só os votos dados de 2024 (então o comparecimento começa em 100%)
const zeroDo = (pais: string): Cenario => ({ ...CENARIO_ZERO, pais: pais === 'brasil' ? undefined : pais, ...(pais === 'eua' ? { comparecimento: 100, invalidos: 1 } : {}) });
const realDo = (pais: string, ano: number, turno: 1 | 2, eleicao?: string): Cenario => ({ ...cenarioReal(ano, turno), pais: pais === 'brasil' ? undefined : pais, eleicao });

/** unidades a partir de um arquivo do TSE (Brasil por município, com o exterior, ou por zona: "{ibge}-{zona}") */
const unidadesDe = (a: ArquivoResultado): UnidadeSim[] => Object.entries(a.mun).map(([id, r]) => ({
  id, uf: /^\d{7}/.test(id) ? ufDoIbge(id.slice(0, 7)) : 'zz', eleitorado: r.t[0], comparecimento: r.t[1], validos: r.t[3], votos: r.c.slice(0, a.cands.length),
}));

export default function Simulador() {
  const [cen, setCen] = useState<Cenario>(() => cenarioReal(ANOS_REAIS[0] ?? 2022, 1));
  // cenário compartilhado (#c=...)
  useEffect(() => {
    const m = window.location.hash.match(/^#c=(.+)$/);
    const c = m ? textoParaCenario(m[1]) : null;
    if (c) setCen(c);
  }, []);
  const mudar = useCallback((f: (c: Cenario) => Cenario) => setCen((c) => f(c)), []);
  const pais = cen.pais ?? 'brasil';
  const br = pais === 'brasil';

  // ---- dados de partida: Brasil (arquivos do TSE e a malha municipal ou de zonas) ou a base do país
  // Brasil: cargo (Presidente, Governador, Senador), estado e detalhe (municípios ou zonas, ADR 0074)
  const esc = escopoBR(cen);
  const cargo = esc.cargo as CargoSim;
  const ambito = br ? esc.ambito : 'br';
  const zonas = br && esc.nivel === 'zonas' && cargo !== 'prefeito';
  // ADR 0152: o Brasil por estado, os locais de votação de uma cidade (2026) e Prefeito (zonas ou locais da cidade)
  const porEstados = br && esc.nivel === 'estados';
  const locaisN = br && esc.nivel === 'locais';
  const prefeito = br && cargo === 'prefeito';
  const cidade = br ? esc.cidade : '';
  const naCidade = prefeito || locaisN;
  // do zero: Presidente 2022 (os locais, de 2026; Prefeito, a cidade em 2024); na eleição real, o arquivo do cargo
  const anoBase = cen.modo === 'real' ? cen.ano : prefeito ? 2024 : locaisN ? 2026 : 2022;
  const turnoBase = cen.modo === 'real' ? cen.turno : 1;
  const cargoArq: CargoSim = cen.modo === 'real' || prefeito ? cargo : 'presidente';
  const urlArq = prefeito ? `/data/${anoBase}/prefeito/${turnoBase}/cidade/${cidade}.json`
    : locaisN ? `/data/${anoBase}/${cargoArq}/${turnoBase}/locais/${ambito}.json`
    : zonas ? `/data/${anoBase}/${cargoArq}/${turnoBase}/zonas-cidade/${ambito}.json` : urlResultado(anoBase, cargoArq, turnoBase, cargoArq === 'presidente' ? 'br' : ambito);
  const arq = useArquivo(br ? () => buscar<ArquivoResultado>(urlArq) : null, `sim:${urlArq}`);
  const inclBR = useArquivo(br ? () => buscar<{ ref: string; incl: Record<string, number> }>('/data/suposicao/brasil.json') : null, 'sim-incl-br');
  // zonas: a inclinação de cada uma, do 2º turno de Presidente de 2022 por zona (a mesma regra dos municípios)
  const zonasInc = zonas || (prefeito && esc.nivel === 'zonas');
  const z2t = useArquivo(zonasInc ? () => buscar<ArquivoResultado>(`/data/2022/presidente/2/zonas-cidade/${ambito}.json`) : null, `sim-z2t:${zonasInc ? ambito : ''}`);
  // locais: a inclinação de cada um, do 2º turno de Presidente de 2026 por local; e o município de cada local
  const locInc = esc.nivel === 'locais' && br;
  const l2t = useArquivo(locInc ? () => buscar<ArquivoResultado>(`/data/2026/presidente/2/locais/${ambito}.json`) : null, `sim-l2t:${locInc ? ambito : ''}`);
  const anoLoc = prefeito ? anoBase : 2026;
  const locaisUf = useArquivo(locInc ? () => buscarLocais(anoLoc, ambito) : null, `sim-loc:${locInc ? `${anoLoc}:${ambito}` : ''}`);
  const base = useArquivo(br ? null : () => buscarBase(pais), `sim-base:${pais}`);
  const b = !br && base.dados?.pais === pais ? base.dados : null;
  const anoMalha = cen.modo === 'real' || naCidade ? anoBase : zonas ? 2022 : 2026;
  const chaveMalha = `${ambito}:${anoMalha}:${esc.nivel}:${naCidade ? cidade : ''}`;
  const malhaBR = useArquivo<Malha>(br ? () => (naCidade ? buscarMalhaCidade(anoMalha, ambito, cidade, esc.nivel === 'locais' ? 'locais' : 'zonas').then((x) => x.malha)
    : porEstados ? buscarMalhaEstados(anoMalha) : zonas ? buscarMalhaZonas(anoMalha, ambito) : buscarMalha(ambito, anoMalha)) : null, `sim-malha:${chaveMalha}`);
  const malhaPais = useArquivo<Malha>(b ? () => buscarMalhaBase(b) : null, `sim-malha-pais:${b?.pais ?? ''}`);
  const municipios = useArquivo(br ? () => buscar<Municipio[]>(`/data/${anoBase}/municipios.json`) : null, `sim-mun:${anoBase}`);
  const a = br && arq.dados && !(arq.dados as { resumo?: boolean }).resumo ? arq.dados : null;
  // zonas: cidades sem zona desenhada e pedaços da cidade da época entram com o contorno do município (ADR 0073)
  const malhaZ = useMemo(() => (zonas && malhaBR.dados && a ? completarZonas(malhaBR.dados, a.mun) : malhaBR.dados), [zonas, malhaBR.dados, a]);
  const malha = br ? { dados: malhaZ, carregando: malhaBR.carregando } : malhaPais;
  const eleicaoPais = b ? b.eleicoes.find((x) => x.slug === cen.eleicao) ?? b.eleicoes[b.eleicoes.length - 1] : null;
  // eleição real: os candidatos vêm do arquivo (o cenário guarda só os ajustes)
  useEffect(() => {
    if (cen.modo !== 'real') return;
    const cs = a ? a.cands.map((c) => ({ nome: titulo(c.nome), partido: c.partido, lado: ladoBR(c.partido) }))
      : eleicaoPais ? eleicaoPais.cands.map((c) => ({ nome: c.n, partido: c.s, lado: c.lado, ...(c.cor ? { cor: c.cor } : {}) })) : null;
    if (!cs) return;
    setCen((c) => {
      if (c.modo !== 'real') return c;
      const reais = c.cands.filter((x) => !x.incluido);
      const inc = c.cands.filter((x) => x.incluido);
      return reais.length !== cs.length || reais.some((x, i) => x.nome !== cs[i].nome) ? { ...c, cands: [...cs, ...inc], ajustes: [], retiradas: [] } : c;
    });
  }, [a, eleicaoPais, cen.modo]);
  const unidades = useMemo(() => {
    if (br) {
      if (!a) return [];
      const inclM = inclBR.dados?.incl ?? {};
      if (zonas) {
        if (!z2t.dados) return [];
        const inclZ = inclinacaoZonas(z2t.dados, inclM);
        return unidadesDe(a).map((u) => ({ ...u, incl: inclZ[u.id] ?? inclM[u.id.slice(0, 7)] ?? 0 }));
      }
      // Prefeito e locais: só as zonas («ibge-zona») ou os locais («local-zona-número») da cidade
      if (naCidade) {
        if (esc.nivel === 'locais') {
          if (!l2t.dados || !locaisUf.dados) return [];
          const loc = locaisUf.dados;
          const cidadeDe = (id: string) => loc.porId.get(id)?.ibge;
          const inclL = inclinacaoLocais(l2t.dados, cidadeDe, inclM);
          return unidadesDe(a).filter((u) => /^\d+-\d+-\d+$/.test(u.id) && (prefeito || cidadeDe(u.id) === cidade)).map((u) => ({ ...u, uf: ambito, incl: inclL[u.id] ?? inclM[cidade] ?? 0 }));
        }
        if (!z2t.dados) return [];
        const inclZ = inclinacaoZonas(z2t.dados, inclM);
        return unidadesDe(a).filter((u) => /^\d{7}-\d+$/.test(u.id)).map((u) => ({ ...u, incl: inclZ[u.id] ?? inclM[cidade] ?? 0 }));
      }
      const ms = unidadesDe(a).filter((u) => ambito === 'br' || u.uf === ambito).map((u) => ({ ...u, incl: inclM[u.id] ?? 0 }));
      if (!porEstados) return ms;
      // Brasil por estado: cada estado soma os municípios; a inclinação é a média dos municípios pesada pelos votos válidos
      const est = new Map<string, UnidadeSim>();
      for (const u of ms) {
        const e = est.get(u.uf) ?? { id: u.uf, uf: u.uf, eleitorado: 0, comparecimento: 0, validos: 0, votos: u.votos.map(() => 0), incl: 0 };
        e.eleitorado += u.eleitorado; e.comparecimento += u.comparecimento; e.validos += u.validos; e.incl = (e.incl ?? 0) + (u.incl ?? 0) * u.validos;
        u.votos.forEach((v, i) => { e.votos[i] += v; });
        est.set(u.uf, e);
      }
      return [...est.values()].map((e) => ({ ...e, incl: e.validos ? (e.incl ?? 0) / e.validos : 0 }));
    }
    return b ? unidadesDaBase(b, eleicaoPais?.slug) : [];
  }, [br, a, inclBR.dados, ambito, zonas, z2t.dados, b, eleicaoPais, naCidade, esc.nivel, l2t.dados, locaisUf.dados, prefeito, cidade, porEstados]);
  const n = cen.cands.length;
  const regioes: [string, string][] = useMemo(() => (br ? UFS_SIGLA.map((u) => [u, u.toUpperCase()] as [string, string]) : Object.entries(b?.regioes ?? {}).sort((x, y) => x[1].localeCompare(y[1]))), [br, b]);
  const unidadeRot: [string, string] = br ? (porEstados ? ['estado', 'estados'] : esc.nivel === 'locais' ? ['local', 'locais'] : zonas || esc.nivel === 'zonas' ? ['zona', 'zonas'] : ['município', 'municípios']) : b?.unidade ?? ['área', 'áreas'];

  // ---- projeção e apuração
  const proj = useMemo(() => (unidades.length && n ? projetar(cen, unidades) : null), [cen, unidades, n]);
  const [t, setT] = useState(1);
  const [rodando, setRodando] = useState(false);
  const [duracao, setDuracao] = useState(60);
  const inicio = useRef<{ t0: number; ref: number } | null>(null);
  useEffect(() => {
    if (!rodando) return;
    let quadro = 0, ultimo = 0;
    const passo = (agora: number) => {
      if (!inicio.current) inicio.current = { t0: agora, ref: t };
      const novo = Math.min(1, inicio.current.ref + (agora - inicio.current.t0) / (duracao * 1000));
      if (agora - ultimo > 180 || novo >= 1) { setT(novo); ultimo = agora; }
      if (novo >= 1) { setRodando(false); return; }
      quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => { cancelAnimationFrame(quadro); inicio.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rodando, duracao]);
  // mudou o cenário: mostra o resultado final (a apuração recomeça quando pedir)
  useEffect(() => { setRodando(false); setT(1); }, [cen]);
  const apurado = useMemo(() => (proj ? apuradoAte(proj, t, n) : null), [proj, t, n]);
  const final = useMemo(() => (proj ? apuradoAte(proj, 1, n) : null), [proj, n]);
  // partidos da lista de cada candidato: no Brasil a paleta do site; fora, os partidos (a legenda) das eleições do país
  const legendas = useArquivo(br ? null : () => buscar<Record<string, { s: string; r: string; cor?: string; lado?: number }[]>>('/data/suposicao/legendas.json'), 'sim-legendas');
  const legenda = useMemo<ItemLegenda[]>(() => {
    if (br) return PARTIDOS.map((p, k) => ({ sigla: p.sigla, rotulo: `${p.numero} · ${p.nome}${k >= ATUAIS ? ' (extinto)' : ''}`, cor: p.cor, lado: ladoBR(p.sigla) }));
    // os partidos do país no site (scripts/suposicao/legendas.py: a tabela de cores e logos e a base da suposição)
    return (legendas.dados?.[pais] ?? []).map((x) => ({ sigla: x.s, rotulo: x.r, cor: x.cor, lado: x.lado }));
  }, [br, legendas.dados, pais]);
  // slide 1920 × 1080 (ADR 0066, 0075): o resultado da suposição, como nos mapas
  const [slide, setSlide] = useState<{ dados: DadosSlide; mapa: { svg: string; w: number; h: number } | null } | null>(null);
  const [pedidoSlide, setPedidoSlide] = useState(0);

  // ---- cores
  const faixas: Faixas[] = useMemo(() => {
    if (!n) return [];
    const auto = atribuirCores(cen.cands.map((c) => c.partido || c.nome));
    return cen.cands.map((c, i) => (c.cor ? gerarFaixas(c.cor) : auto[i]));
  }, [cen.cands, n]);
  const idxUnidade = useMemo(() => new Map(unidades.map((u, k) => [u.id, k])), [unidades]);
  const coresMapa = useMemo(() => {
    const m = malha.dados;
    if (!m || !proj || !faixas.length) return null;
    const r = new Map<string, string>();
    for (const f of m.municipios.features) {
      const fid = String(f.id);
      const pr = f.properties as { id?: string; z?: string } | null;
      // a área que "votou junto" (pedaço da cidade por baixo das zonas, ADR 0073) tem a cor de quem recebeu os votos
      const ibge = br ? String(pr?.z ?? pr?.id ?? f.id) : fid;
      const k = idxUnidade.get(ibge);
      if (k === undefined) { r.set(fid, SEM_DADOS); continue; }
      const q = parteApurada(proj, k, t);
      if (q <= 0) { r.set(fid, NEUTRO['10']); continue; }
      const v = proj.votos[k];
      let iv = 0; for (let i = 1; i < n; i++) if (v[i] > v[iv]) iv = i;
      const val = proj.validos[k] || 1;
      r.set(fid, corDaFaixa(faixas[iv], v[iv] / val));
    }
    return r;
  }, [malha.dados, proj, faixas, idxUnidade, t, n, br]);
  const nomes = useMemo(() => (br ? new Map<string, string>([...(municipios.dados ?? []).map((m) => [m.ibge, `${titulo(m.nome)} (${m.uf.toUpperCase()})`] as [string, string]),
    ...(porEstados ? UFS_SIGLA.map((u) => [u, nomeAbrangencia(u)] as [string, string]) : []),
    ...(locaisUf.dados ? [...locaisUf.dados.porId].map(([id, l]) => [id, titulo(l.nome)] as [string, string]) : [])])
    : new Map(Object.entries(b?.nomes ?? {}).map(([id, nm]) => [id, `${nm} (${b?.regioes[b.unidades[idxUnidade.get(id) ?? -1]?.[1] ?? ''] ?? ''})`]))), [br, municipios.dados, b, idxUnidade, porEstados, locaisUf.dados]);
  const descrever = useCallback((fid: string) => {
    const f = malha.dados?.municipios.features.find((x) => String(x.id) === fid);
    const pr = f?.properties as { id?: string; z?: string } | null;
    const ibge = br ? String(pr?.z ?? pr?.id ?? fid) : fid;
    const k = idxUnidade.get(ibge);
    const zm = /^(\d{7})-(\d+)$/.exec(ibge);
    const nome = zm ? `${nomes.get(zm[1]) ?? zm[1]} · Zona ${zm[2]}` : nomes.get(ibge) ?? ibge;
    if (k === undefined || !proj) return { titulo: nome, linha: 'Sem dado' };
    const q = parteApurada(proj, k, t);
    if (q <= 0) return { titulo: nome, linha: 'Ainda não apurado' };
    const v = proj.votos[k];
    let iv = 0; for (let i = 1; i < n; i++) if (v[i] > v[iv]) iv = i;
    return { titulo: nome, linha: `${cen.cands[iv]?.nome}: ${pct(v[iv] / (proj.validos[k] || 1), 1)}${q < 1 ? ` · ${pct(q, 0)} das urnas` : ''}` };
  }, [malha.dados, idxUnidade, nomes, proj, t, n, cen.cands, br]);

  // ---- compartilhar
  const [copiado, setCopiado] = useState(false);
  const compartilhar = useCallback(() => {
    const url = `${window.location.origin}${window.location.pathname}#c=${cenarioParaTexto(cen)}`;
    window.history.replaceState(null, '', url);
    navigator.clipboard?.writeText(url).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 2000); }, () => {});
  }, [cen]);

  const { larguras, mudar: mudarLargura } = useLarguras();
  const [recolhido, setRecolhido] = useState(false);
  const ids = { modo: useId(), ano: useId(), vel: useId(), pais: useId() };
  const regraSim = br ? (cargo === 'senador' ? 'unico' : 'maioria') : b?.regra ?? 'maioria';
  const segundoSim = br ? cen.modo === 'real' && cen.turno === 2 : cen.modo === 'real' && /-2[tv]$/.test(eleicaoPais?.slug ?? '');
  const vagasSim = br && cargo === 'senador' && cen.modo === 'real' ? a?.vagas ?? 1 : 1;
  // o slide mostra o resultado final da suposição (toda a apuração), com quem vence ou vai ao 2º turno
  const dadosSlide = (): DadosSlide => {
    const f = final!, val = f.validos || 1;
    const ordem = cen.cands.map((c, i) => ({ c, i, v: f.votos[i] ?? 0 })).filter((x) => x.v > 0).sort((x, y) => y.v - x.v);
    const p1 = ordem[0] ? ordem[0].v / val : 0, p2 = ordem[1] ? ordem[1].v / val : 0;
    const vence = decidir(regraSim, segundoSim, p1, p2, ordem.length);
    const anoTxt = cen.modo === 'real' ? (br ? String(cen.ano) : (eleicaoPais?.rotulo.match(/\d{4}/)?.[0] ?? '')) : '';
    const tipo = br ? { presidente: 'Eleições presidenciais', governador: 'Eleições para governador', senador: 'Eleições para o Senado', prefeito: 'Eleições para prefeito' }[cargo] : 'Eleições';
    return {
      ano: anoTxt || String(new Date().getFullYear()),
      turno: br && cargo === 'senador' ? 'Turno único' : segundoSim ? 'Segundo turno' : 'Primeiro turno',
      local: br ? (prefeito || locaisN ? (nomes.get(cidade) ?? nomeAbrangencia(ambito)) : ambito === 'br' ? 'Brasil' : nomeAbrangencia(ambito)) : b?.nome ?? '',
      tipo: `${tipo} · suposição`,
      suposicao: true,
      pais: LOGOS_PAIS[pais] ?? 'br',
      arquivo: `sigoli-suposicao-${pais}`,
      cands: ordem.map((x, k) => ({
        nome: x.c.nome, partido: x.c.partido || x.c.nome, logo: x.c.partido ? pastaLogo(x.c.partido) : undefined,
        pct: x.v / val, votos: x.v, cor: faixas[x.i]?.['50'] ?? NEUTRO['50'],
        eleito: vence && k < vagasSim, segundoTurno: !vence && k < 2,
      })),
    };
  };
  const carregando = br ? arq.carregando || malha.carregando || z2t.carregando || l2t.carregando || locaisUf.carregando : base.carregando || malha.carregando;
  const ondeTxt = ambito === 'br' ? '' : ` (${naCidade ? nomes.get(cidade) ?? cidade : nomeAbrangencia(ambito)})`;
  const erroArq = br
    ? (arq.erro || (arq.dados && !a) ? `${nomeCargo(cargoArq)} ${anoBase}${turnoBase === 2 ? ', 2º turno,' : ''}${ondeTxt} não tem o resultado por ${unidadeRot[0]} no site.` : null)
    : base.erro ? 'Não foi possível carregar a base deste país.' : null;
  const marca = br
    ? `Suposição eleitoral · ${nomeCargo(cargo)}${ambito === 'br' ? '' : ` · ${naCidade ? nomes.get(cidade) ?? cidade : nomeAbrangencia(ambito)}`}, ${unidadeRot[0]} a ${unidadeRot[0]}`
    : `Suposição eleitoral · ${b?.nome ?? ''}, ${unidadeRot[0]} a ${unidadeRot[0]}`;
  const baseTexto = br ? `TSE (${nomeCargo(cargoArq)} ${anoBase}${turnoBase === 2 ? ', 2º turno' : ''}${ondeTxt})` : cen.modo === 'real' ? `${b?.nome ?? ''}, ${eleicaoPais?.rotulo ?? ''}` : `eleitorado de ${b?.eleitoradoDe ?? ''}`;
  const refGeo = br ? (esc.nivel === 'locais' ? 'Presidente 2026 (2º turno) por local de votação' : esc.nivel === 'zonas' ? 'Presidente 2022 (2º turno) por zona' : inclBR.dados?.ref ?? 'Brasil, Presidente 2022 (2º turno)') : b?.ref ?? '';

  return (
    <div className="app" style={{ '--col-esq': `${larguras.esq}px`, '--col-dir': `${larguras.dir}px` } as React.CSSProperties}>
      <Alcas larguras={larguras} mudar={mudarLargura} />
      <aside className="filtros simulador" aria-label="Cenário" data-recolhido={recolhido}>
        {/* celular: o cenário recolhe para o mapa ficar grande (ADR 0074) */}
        <div className="sim-barra-celular">
          <Link href="/" className="marca" aria-label="Sigoli.TSE, página inicial"><b>Sigoli</b><span>.TSE</span></Link>
          <button type="button" className="botao-pequeno" aria-expanded={!recolhido} onClick={() => setRecolhido((x) => !x)}>{recolhido ? 'Cenário ▾' : 'Fechar cenário ▴'}</button>
          <button type="button" className="botao-pequeno" disabled={!proj} onClick={() => { setRecolhido(true); if (t >= 1) setT(0); setRodando(true); }}>{t >= 1 ? '▶ Apurar' : '▶ Continuar'}</button>
        </div>
        <div className="bloco-marca">
          <Link href="/" className="marca" aria-label="Sigoli.TSE, página inicial"><b>Sigoli</b><span>.TSE</span></Link>
          <p className="marca-sub">{marca}</p>
        </div>

        <div className="campo">
          <label className="campo-rotulo" htmlFor={ids.pais}>País</label>
          <select id={ids.pais} className="select" value={pais}
            onChange={(e) => { const p = e.target.value; setCen((c) => (c.modo === 'zero' ? { ...zeroDo(p), cands: c.cands, base: c.base, ruido: c.ruido, geografia: c.geografia } : realDo(p, ANOS_REAIS[0] ?? 2022, 1))); }}>
            {PAISES_SIM.map(([k, nm, fl]) => <option key={k} value={k}>{fl} {nm}</option>)}
          </select>
        </div>

        <div className="campo">
          <span className="campo-rotulo" id={ids.modo}>Ponto de partida</span>
          <div className="segmentado nivel" role="group" aria-labelledby={ids.modo}>
            <button type="button" aria-pressed={cen.modo === 'real'} onClick={() => setCen((c) => { const e = escopoBR(c); return br ? { ...realDo(pais, ANOS_CARGO[e.cargo as CargoSim][0] ?? 2022, 1), cargo: e.cargo, ambito: e.ambito, nivel: e.nivel, cidade: e.cidade } : realDo(pais, ANOS_REAIS[0] ?? 2022, 1); })}>Eleição real</button>
            <button type="button" aria-pressed={cen.modo === 'zero'} onClick={() => setCen((c) => { const e = escopoBR(c); return br ? { ...zeroDo(pais), cargo: e.cargo, ambito: e.ambito, nivel: e.nivel, cidade: e.cidade } : zeroDo(pais); })}>Do zero</button>
          </div>
        </div>

        {br ? <EscopoBR cen={cen} setCen={setCen} /> : null}

        {cen.modo === 'real' ? (
          <div className="campo">
            <label className="campo-rotulo" htmlFor={ids.ano}>Eleição</label>
            {br ? (
              <>
                <select id={ids.ano} className="select" value={cen.ano} onChange={(e) => { const x = Number(e.target.value); setCen((c) => ({ ...c, ...cenarioReal(x, cargo === 'senador' ? 1 : c.turno), cargo: c.cargo, ambito: c.ambito, nivel: c.nivel, cidade: c.cidade, cands: c.cands.filter((k) => k.incluido) })); }}>
                  {(ANOS_CARGO[cargo].includes(cen.ano) ? ANOS_CARGO[cargo] : [cen.ano, ...ANOS_CARGO[cargo]]).map((x) => <option key={x} value={x}>{nomeCargo(cargo)} {x}</option>)}
                </select>
                {cargo !== 'senador' ? (
                  <div className="segmentado nivel" role="group" aria-label="Turno" style={{ marginTop: 6 }}>
                    <button type="button" aria-pressed={cen.turno === 1} onClick={() => setCen((c) => ({ ...c, ...cenarioReal(c.ano, 1), cargo: c.cargo, ambito: c.ambito, nivel: c.nivel, cidade: c.cidade, cands: c.cands.filter((k) => k.incluido) }))}>1º turno</button>
                    <button type="button" aria-pressed={cen.turno === 2} onClick={() => setCen((c) => ({ ...c, ...cenarioReal(c.ano, 2), cargo: c.cargo, ambito: c.ambito, nivel: c.nivel, cidade: c.cidade, cands: c.cands.filter((k) => k.incluido) }))}>2º turno</button>
                  </div>
                ) : null}
              </>
            ) : (
              <select id={ids.ano} className="select" value={eleicaoPais?.slug ?? ''} onChange={(e) => { const x = e.target.value; setCen((c) => ({ ...realDo(pais, c.ano, 1, x), cands: c.cands.filter((k) => k.incluido) })); }}>
                {(b?.eleicoes ?? []).map((x) => <option key={x.slug} value={x.slug}>{x.rotulo}</option>)}
              </select>
            )}
            <EditorIncluidos cen={cen} mudar={mudar} regioes={regioes} br={br} legenda={legenda} />
          </div>
        ) : (
          <EditorCandidatos cen={cen} mudar={mudar} unidades={unidades} br={br} eleitoradoDe={br ? '2022' : b?.eleitoradoDe ?? ''} temEleitorado={br || !!b?.temEleitorado} legenda={legenda} />
        )}

        <EditorGeografia cen={cen} mudar={mudar} refGeo={refGeo} />
        <EditorAjustes cen={cen} mudar={mudar} ambito={ambito} br={br} regioes={regioes} />
        <EditorRetiradas cen={cen} mudar={mudar} />
        <EditorSegundo cen={cen} mudar={mudar} />

        <div className="campo">
          <label className="campo-rotulo" htmlFor={ids.vel}>Apuração</label>
          <select id={ids.vel} className="select" value={duracao} onChange={(e) => setDuracao(Number(e.target.value))}>
            {VELOCIDADES.map(([s, r]) => <option key={s} value={s}>Em {r}</option>)}
          </select>
          <div className="sim-botoes">
            <button type="button" className="botao-pequeno" disabled={!proj} onClick={() => { if (t >= 1) setT(0); setRodando(true); }}>{t >= 1 ? '▶ Apurar' : '▶ Continuar'}</button>
            <button type="button" className="botao-pequeno" disabled={!rodando} onClick={() => setRodando(false)}>⏸ Pausar</button>
            <button type="button" className="botao-pequeno" disabled={!proj} onClick={() => { setRodando(false); setT(1); }}>Resultado final</button>
          </div>
        </div>
        <div className="campo">
          <button type="button" className="botao-pequeno" onClick={() => { setRodando(false); setT(1); setPedidoSlide((n) => n + 1); }} disabled={!final || !malha.dados}>Gerar slide do resultado</button>
          <button type="button" className="botao-pequeno" onClick={compartilhar}>{copiado ? 'Link copiado' : 'Copiar o link deste cenário'}</button>
        </div>
      </aside>

      <main className="mapa" aria-label="Mapa da simulação">
        {malha.dados ? (
          <Mapa
            chave={br ? `sim:${chaveMalha}` : `sim:${pais}`} malha={malha.dados} cores={coresMapa}
            selecionado={null} destaque={null} mundo={false} aoSelecionar={() => {}} descrever={descrever}
            nomeArquivo={`sigoli-suposicao-${pais}-${cen.modo}`} tracoArea={unidades.length > 4000 ? TRACO_FINO : undefined}
            aoSlide={final ? (m) => setSlide({ mapa: m, dados: dadosSlide() }) : undefined} pedidoSlide={pedidoSlide}
          />
        ) : null}
        {carregando ? <Carregando texto="Carregando a eleição de partida…" /> : null}
        <p className="creditos-mapa">{`Suposição: não é resultado oficial · Base: ${baseTexto} · Geografia: ${refGeo}`}</p>
      </main>

      {slide ? <GeradorSlide dados={slide.dados} mapa={slide.mapa} aoFechar={() => setSlide(null)} /> : null}
      <Placar cen={cen} apurado={apurado} final={final} faixas={faixas} t={t} erro={erroArq} total={unidades.length}
        unidade={unidadeRot} regra={regraSim} segundoTurno={segundoSim || !!cen.segundo} vagas={vagasSim}
        aoSimularSegundo={(a, b) => { mudar((c) => ({ ...c, segundo: { a, b, transf: c.cands.map((_, i) => i).filter((i) => i !== a && i !== b).map((i) => transfPadrao(c, i, a, b)) } })); setT(0); setRodando(true); }}
        rodapeBase={cen.modo === 'real'
          ? (br ? `Parte dos votos reais de ${nomeCargo(cargo)} em ${cen.ano}${cen.turno === 2 ? ' (2º turno)' : ''}${ondeTxt} em cada ${unidadeRot[0]} (TSE)` : `Parte dos votos reais de ${b?.nome ?? ''} (${eleicaoPais?.rotulo ?? ''}) em cada ${unidadeRot[0]}`)
          : `Candidatos inventados, espalhados pelo eleitorado real (${br ? `2022, TSE${ondeTxt}` : b?.eleitoradoDe ?? ''}) com a geografia eleitoral e a variação escolhida entre ${unidadeRot[1]}`}
        refGeo={refGeo} />
    </div>
  );
}

type Mudar = (f: (c: Cenario) => Cenario) => void;

/** Brasil: cargo, estado e detalhe do mapa (ADR 0074). Na eleição real, trocar o cargo leva à eleição mais recente dele. */
function EscopoBR({ cen, setCen }: { cen: Cenario; setCen: React.Dispatch<React.SetStateAction<Cenario>> }) {
  const { cargo, ambito, nivel, cidade } = escopoBR(cen);
  const id = useId();
  // Prefeito e locais: as cidades do estado (ADR 0152)
  const anoMun = cen.modo === 'real' ? cen.ano : 2024;
  const lista = useArquivo(cargo === 'prefeito' || nivel === 'locais' ? () => buscar<Municipio[]>(`/data/${anoMun}/municipios.json`) : null, `sim-cidades:${anoMun}`);
  const cidades = useMemo(() => (lista.dados ?? []).filter((m) => m.uf === ambito).sort((x, y) => x.nome.localeCompare(y.nome)), [lista.dados, ambito]);
  const limparAjustes = (c: Cenario, amb: string) => (amb === 'br' ? c.ajustes : c.ajustes.filter((x) => x.alvo === 'br' || x.alvo === amb));
  const trocarCargo = (k: CargoSim) => setCen((c) => {
    const amb = k === 'presidente' ? (ambito === 'br' ? 'br' : ambito) : ambito === 'br' || (k === 'prefeito' && ambito === 'df') ? 'sp' : ambito;
    if (c.modo === 'zero') return { ...c, cargo: k, ambito: amb, ajustes: limparAjustes(c, amb) };
    const ano = ANOS_CARGO[k].includes(c.ano) ? c.ano : ANOS_CARGO[k][0] ?? c.ano;
    return { ...c, ...cenarioReal(ano, k === 'senador' ? 1 : c.turno), cargo: k, ambito: amb, nivel: c.nivel, cidade: c.cidade, cands: c.cands.filter((x) => x.incluido) };
  });
  const trocarEstado = (amb: string) => setCen((c) => (c.modo === 'zero' || cargo === 'presidente'
    ? { ...c, cargo, ambito: amb, ajustes: limparAjustes(c, amb) }
    : { ...c, ...cenarioReal(c.ano, c.turno), cargo, ambito: amb, nivel: c.nivel, cidade: c.cidade, cands: c.cands.filter((x) => x.incluido) }));
  return (
    <div className="campo">
      <span className="campo-rotulo" id={`${id}-c`}>Cargo</span>
      <div className="segmentado nivel cargos-sim" role="group" aria-labelledby={`${id}-c`}>
        {CARGOS_SIM.map(([k, r]) => <button key={k} type="button" aria-pressed={cargo === k} onClick={() => trocarCargo(k)}>{r}</button>)}
      </div>
      <label className="campo-rotulo" htmlFor={`${id}-e`} style={{ marginTop: 8 }}>Onde</label>
      <select id={`${id}-e`} className="select" value={ambito} onChange={(e) => trocarEstado(e.target.value)}>
        {cargo === 'presidente' ? <option value="br">Brasil inteiro</option> : null}
        {UFS_SIGLA.filter((u) => cargo !== 'prefeito' || u !== 'df').map((u) => <option key={u} value={u}>{nomeAbrangencia(u)}</option>)}
      </select>
      {cargo === 'prefeito' || nivel === 'locais' ? (
        <>
          <label className="campo-rotulo" htmlFor={`${id}-m`} style={{ marginTop: 8 }}>Cidade</label>
          <select id={`${id}-m`} className="select" value={cidade} onChange={(e) => { const v = e.target.value; setCen((c) => (c.modo === 'zero' || cargo !== 'prefeito' ? { ...c, cargo, ambito, nivel, cidade: v } : { ...c, ...cenarioReal(c.ano, c.turno), cargo, ambito, nivel, cidade: v, cands: c.cands.filter((x) => x.incluido) })); }}>
            {cidades.length ? cidades.map((m) => <option key={m.ibge} value={m.ibge}>{titulo(m.nome)}</option>) : <option value={cidade}>{cidade}</option>}
          </select>
        </>
      ) : null}
      <span className="campo-rotulo" id={`${id}-n`} style={{ marginTop: 8 }}>Ver por</span>
      <div className="segmentado nivel" role="group" aria-labelledby={`${id}-n`}>
        {ambito === 'br' ? (
          <>
            <button type="button" aria-pressed={nivel === 'municipios'} onClick={() => setCen((c) => ({ ...c, cargo, ambito, nivel: 'municipios' }))}>Municípios</button>
            <button type="button" aria-pressed={nivel === 'estados'} onClick={() => setCen((c) => ({ ...c, cargo, ambito, nivel: 'estados' }))}>Estados</button>
          </>
        ) : (
          <>
            {cargo !== 'prefeito' ? <button type="button" aria-pressed={nivel === 'municipios'} onClick={() => setCen((c) => ({ ...c, cargo, ambito, nivel: 'municipios' }))}>Municípios</button> : null}
            <button type="button" aria-pressed={nivel === 'zonas'} onClick={() => setCen((c) => ({ ...c, cargo, ambito, nivel: 'zonas' }))}>Zonas</button>
            <button type="button" aria-pressed={nivel === 'locais'} onClick={() => setCen((c) => ({ ...c, cargo, ambito, nivel: 'locais', ...(cargo !== 'prefeito' && c.modo === 'real' && c.ano !== 2026 ? { ...cenarioReal(2026, c.turno), cargo, ambito, nivel: 'locais', cidade: c.cidade, cands: c.cands.filter((x) => x.incluido) } : {}) }))}>Locais</button>
          </>
        )}
      </div>
      {ambito === 'br' ? <p className="marca-sub dica-nivel">Zonas e locais de votação: escolha um estado.</p> : null}
      {nivel === 'locais' && cargo !== 'prefeito' ? <p className="marca-sub dica-nivel">Locais de votação: os de 2026, numa cidade.</p> : null}
    </div>
  );
}

/** políticos reais (candidatos a Presidente, Governador e Senador nos arquivos do site), para sugerir nomes */
let politicos: Promise<[string, string, string][]> | null = null;
const buscarPoliticos = () => (politicos ??= buscar<[string, string, string][]>('/data/politicos.json').catch(() => []));

/** eleição real: candidatos incluídos à mão (políticos reais ou próprios), com o % no país e, se quiser, por estado */
function EditorIncluidos({ cen, mudar, regioes, br, legenda }: { cen: Cenario; mudar: Mudar; regioes: [string, string][]; br: boolean; legenda: ItemLegenda[] }) {
  const [lista, setLista] = useState<[string, string, string][]>([]);
  const idLista = useId();
  const idPart = useId();
  const doPartido = (v: string) => { const p = legenda.find((x) => x.sigla.toUpperCase() === v.trim().toUpperCase()); return p ? { ...(p.cor ? { cor: p.cor } : {}), ...(p.lado !== undefined ? { lado: p.lado } : {}) } : br ? { lado: ladoBR(v) } : {}; };
  useEffect(() => { if (br) buscarPoliticos().then(setLista); else setLista([]); }, [br]);
  const porNome = useMemo(() => new Map(lista.map((p) => [p[0].toUpperCase(), p])), [lista]);
  const idx = cen.cands.map((c, i) => [c, i] as const).filter(([c]) => c.incluido);
  const set = (i: number, f: (c: Cenario['cands'][number]) => Cenario['cands'][number]) => mudar((c) => ({ ...c, cands: c.cands.map((x, k) => (k === i ? f(x) : x)) }));
  const tirar = (i: number) => mudar((x) => ({
    ...x, cands: x.cands.filter((_, k) => k !== i),
    ajustes: x.ajustes.filter((a) => a.cand !== i).map((a) => ({ ...a, cand: a.cand > i ? a.cand - 1 : a.cand })),
    retiradas: x.retiradas.filter((r) => r.cand !== i && r.para !== i).map((r) => ({ ...r, cand: r.cand > i ? r.cand - 1 : r.cand, para: r.para !== null && r.para > i ? r.para - 1 : r.para })), segundo: undefined,
  }));
  return (
    <div style={{ marginTop: 10 }}>
      <span className="campo-rotulo">Incluir candidatos</span>
      <datalist id={idLista}>{lista.map((p) => <option key={p[0]} value={p[0]}>{`${p[1]} · ${p[2]}`}</option>)}</datalist>
      <datalist id={idPart}>{legenda.map((p) => <option key={p.sigla} value={p.sigla}>{p.rotulo}</option>)}</datalist>
      {idx.map(([c, i]) => (
        <div key={i} className="sim-incluido">
          <div className="sim-linha">
            <input type="color" value={c.cor ?? '#888888'} aria-label={`Cor de ${c.nome}`} onChange={(e) => set(i, (x) => ({ ...x, cor: e.target.value }))} />
            <input className="sim-texto" list={idLista} value={c.nome} aria-label="Nome (político real ou próprio)" placeholder="Nome"
              onChange={(e) => { const v = e.target.value; const p = porNome.get(v.toUpperCase()); set(i, (x) => ({ ...x, nome: v, ...(p && !x.partido ? { partido: p[1], ...doPartido(p[1]) } : {}) })); }} />
            <input className="sim-texto sim-curto" list={idPart} value={c.partido} aria-label="Partido (escolha da lista ou digite)" placeholder="Partido" onChange={(e) => set(i, (x) => ({ ...x, partido: e.target.value, ...doPartido(e.target.value) }))} />
            <SeletorLado valor={c.lado ?? 0} aoMudar={(v) => set(i, (x) => ({ ...x, lado: v }))} />
            <input className="sim-num" type="number" min={0} max={95} step={0.5} value={c.incluido!.pct} aria-label="% no país"
              onChange={(e) => set(i, (x) => ({ ...x, incluido: { ...x.incluido!, pct: Number(e.target.value) } }))} />
            <button type="button" className="sim-x" aria-label={`Tirar ${c.nome}`} onClick={() => tirar(i)}>×</button>
          </div>
          {Object.entries(c.incluido!.porUf ?? {}).map(([uf, v]) => (
            <div key={uf} className="sim-linha sim-uf">
              <select className="select sim-sel" value={uf} aria-label="Região"
                onChange={(e) => set(i, (x) => { const m = { ...x.incluido!.porUf }; const val = m[uf]; delete m[uf]; m[e.target.value] = val; return { ...x, incluido: { ...x.incluido!, porUf: m } }; })}>
                {regioes.map(([u, nm]) => <option key={u} value={u}>{nm}</option>)}
              </select>
              <input className="sim-num" type="number" min={0} max={95} step={0.5} value={v} aria-label={`% em ${uf}`}
                onChange={(e) => set(i, (x) => ({ ...x, incluido: { ...x.incluido!, porUf: { ...x.incluido!.porUf, [uf]: Number(e.target.value) } } }))} />
              <span className="marca-sub">% nesta região</span>
              <button type="button" className="sim-x" aria-label="Tirar o estado"
                onClick={() => set(i, (x) => { const m = { ...x.incluido!.porUf }; delete m[uf]; return { ...x, incluido: { ...x.incluido!, porUf: m } }; })}>×</button>
            </div>
          ))}
          <button type="button" className="botao-pequeno" onClick={() => set(i, (x) => {
            const livre = regioes.find(([u]) => !(x.incluido!.porUf ?? {})[u])?.[0] ?? regioes[0]?.[0] ?? 'sp';
            return { ...x, incluido: { ...x.incluido!, porUf: { ...x.incluido!.porUf, [livre]: x.incluido!.pct } } };
          })}>+ % numa região</button>
        </div>
      ))}
      <button type="button" className="botao-pequeno" disabled={cen.cands.length >= 16}
        onClick={() => mudar((c) => ({ ...c, cands: [...c.cands, { nome: '', partido: '', cor: '#6b8e23', lado: 0, incluido: { pct: 10 } }] }))}>+ Incluir candidato</button>
      <p className="marca-sub dica-nivel">{`${br ? 'Um político real (digite para ver as sugestões) ou um nome seu.' : 'Um nome seu.'} O % dele sai dos demais, na proporção que já tinham, e se espalha pelo mapa conforme o lado dele (geografia eleitoral); o % por região vale no lugar do nacional naquela região.`}</p>
    </div>
  );
}

function EditorCandidatos({ cen, mudar, unidades, br, eleitoradoDe, temEleitorado, legenda }: { cen: Cenario; mudar: Mudar; unidades: UnidadeSim[]; br: boolean; eleitoradoDe: string; temEleitorado: boolean; legenda: ItemLegenda[] }) {
  const setLado = (i: number, v: number) => mudar((c) => ({ ...c, cands: c.cands.map((x, k) => (k === i ? { ...x, lado: v } : x)) }));
  const setCand = (i: number, campo: 'nome' | 'partido' | 'cor', v: string) => mudar((c) => ({ ...c, cands: c.cands.map((x, k) => (k === i ? { ...x, [campo]: v } : x)) }));
  // partido da lista: no Brasil, sigla e cor da paleta do site (o número aparece na lista); fora, os partidos do país
  const escolherPartido = (i: number, sigla: string) => {
    const p = legenda.find((x) => x.sigla.toUpperCase() === sigla.trim().toUpperCase());
    mudar((c) => ({ ...c, cands: c.cands.map((x, k) => (k === i ? { ...x, partido: sigla, ...(p?.cor ? { cor: p.cor } : {}), ...(p?.lado !== undefined ? { lado: p.lado } : br ? { lado: ladoBR(sigla) } : {}) } : x)) }));
  };
  const idLista = useId();
  const soma = cen.base.reduce((x, y) => x + Math.max(0, y), 0);
  const eleitorado = unidades.reduce((x, u) => x + u.eleitorado, 0);
  const comp = Math.round(eleitorado * cen.comparecimento / 100);
  const validos = Math.round(comp * (1 - cen.invalidos / 100));
  return (
    <div className="campo">
      <span className="campo-rotulo">Candidatos e % dos votos válidos</span>
      <datalist id={idLista}>{legenda.map((p) => <option key={p.sigla} value={p.sigla}>{p.rotulo}</option>)}</datalist>
      <div className="sim-tabela">
        {cen.cands.map((c, i) => {
          const p = legenda.find((x) => x.sigla === c.partido);
          return (
            <div key={i} className="sim-linha">
              <input type="color" value={c.cor ?? '#888888'} aria-label={`Cor de ${c.nome}`} onChange={(e) => setCand(i, 'cor', e.target.value)} />
              <input className="sim-texto" value={c.nome} aria-label="Nome" onChange={(e) => setCand(i, 'nome', e.target.value)} />
              <input className="sim-texto sim-curto" list={idLista} value={c.partido} aria-label="Partido (escolha da lista ou digite)" title={p ? p.rotulo : 'Partido próprio'}
                onChange={(e) => escolherPartido(i, e.target.value)} />
              <SeletorLado valor={c.lado ?? 0} aoMudar={(v) => setLado(i, v)} />
              <input className="sim-num" type="number" min={0} max={100} step={0.5} value={cen.base[i] ?? 0} aria-label="% dos votos válidos"
                onChange={(e) => mudar((x) => ({ ...x, base: x.base.map((b, k) => (k === i ? Number(e.target.value) : b)) }))} />
              <button type="button" className="sim-x" aria-label={`Tirar ${c.nome}`} disabled={cen.cands.length <= 2}
                onClick={() => mudar((x) => ({
                  ...x, cands: x.cands.filter((_, k) => k !== i), base: x.base.filter((_, k) => k !== i),
                  ajustes: x.ajustes.filter((a) => a.cand !== i).map((a) => ({ ...a, cand: a.cand > i ? a.cand - 1 : a.cand })),
                  retiradas: x.retiradas.filter((r) => r.cand !== i && r.para !== i).map((r) => ({ ...r, cand: r.cand > i ? r.cand - 1 : r.cand, para: r.para !== null && r.para > i ? r.para - 1 : r.para })), segundo: undefined,
                }))}>×</button>
            </div>
          );
        })}
      </div>
      <p className={`marca-sub dica-nivel${Math.abs(soma - 100) > 0.05 ? ' sim-aviso' : ''}`}>
        Soma: {soma.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%{Math.abs(soma - 100) > 0.05 ? ' — o simulador reparte na proporção (cada um vale % ÷ soma).' : ' ✓'}
        {Math.abs(soma - 100) > 0.05 && soma > 0 ? (
          <button type="button" className="botao-pequeno" style={{ marginLeft: 6 }}
            onClick={() => mudar((c) => { const sm = c.base.reduce((x, y) => x + Math.max(0, y), 0) || 1; return { ...c, base: c.base.map((b) => Math.round(Math.max(0, b) / sm * 1000) / 10) }; })}>Ajustar para 100%</button>
        ) : null}
      </p>
      <div className="sim-botoes">
        <button type="button" className="botao-pequeno" disabled={cen.cands.length >= 12}
          onClick={() => mudar((c) => ({ ...c, cands: [...c.cands, { nome: `Candidato ${String.fromCharCode(65 + c.cands.length)}`, partido: '', cor: '#6b8e23', lado: 0 }], base: [...c.base, 5] }))}>+ Candidato</button>
        <button type="button" className="botao-pequeno" onClick={() => mudar((c) => ({ ...c, semente: Math.floor(Math.random() * 1e9) }))}>Sortear o mapa de novo</button>
      </div>

      <span className="campo-rotulo" style={{ marginTop: 10 }}>Votação</span>
      <div className="sim-votacao">
        <label>Comparecimento
          <span><input className="sim-num" type="number" min={30} max={100} step={0.5} value={cen.comparecimento} onChange={(e) => mudar((c) => ({ ...c, comparecimento: Math.min(100, Math.max(30, Number(e.target.value))) }))} />% do eleitorado</span>
        </label>
        <input type="range" min={30} max={100} step={0.5} value={cen.comparecimento} aria-label="Comparecimento" onChange={(e) => mudar((c) => ({ ...c, comparecimento: Number(e.target.value) }))} />
        <label>Brancos e nulos
          <span><input className="sim-num" type="number" min={0} max={50} step={0.5} value={cen.invalidos} onChange={(e) => mudar((c) => ({ ...c, invalidos: Math.min(50, Math.max(0, Number(e.target.value))) }))} />% de quem votou</span>
        </label>
        <input type="range" min={0} max={50} step={0.5} value={cen.invalidos} aria-label="Brancos e nulos" onChange={(e) => mudar((c) => ({ ...c, invalidos: Number(e.target.value) }))} />
        <label>Variação entre áreas
          <span>{pct(cen.ruido, 0)}</span>
        </label>
        <input type="range" min={0} max={1} step={0.05} value={cen.ruido} aria-label="Variação entre áreas" onChange={(e) => mudar((c) => ({ ...c, ruido: Number(e.target.value) }))} />
      </div>
      {eleitorado ? (
        <dl className="sim-conta">
          <div><dt>{temEleitorado ? `Eleitorado (${eleitoradoDe})` : `Votos dados (${eleitoradoDe})`}</dt><dd className="num">{votos(eleitorado)}</dd></div>
          <div><dt>Votam</dt><dd className="num">{votos(comp)}</dd></div>
          <div><dt>Brancos e nulos</dt><dd className="num">{votos(comp - validos)}</dd></div>
          <div><dt>Votos válidos</dt><dd className="num">{votos(validos)}</dd></div>
          {cen.cands.map((c, i) => (
            <div key={i}><dt>{c.nome || '—'}</dt><dd className="num">≈ {votos(Math.round(validos * Math.max(0, cen.base[i] ?? 0) / (soma || 1)))}</dd></div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}

function SeletorLado({ valor, aoMudar }: { valor: number; aoMudar: (v: number) => void }) {
  return (
    <select className="select sim-sel sim-lado" value={valor} aria-label="Lado (geografia eleitoral)" title="Lado do candidato, para a geografia eleitoral" onChange={(e) => aoMudar(Number(e.target.value))}>
      {LADOS.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
    </select>
  );
}

/** força da geografia eleitoral: quanto o lado do candidato pesa onde a área vota mais à esquerda ou à direita */
function EditorGeografia({ cen, mudar, refGeo }: { cen: Cenario; mudar: Mudar; refGeo: string }) {
  const g = cen.geografia ?? 0.5;
  const usa = cen.modo === 'zero' || cen.cands.some((c) => c.incluido);
  if (!usa) return null;
  return (
    <div className="campo">
      <div className="sim-votacao">
        <label>Geografia eleitoral<span>{g === 0 ? 'desligada' : pct(g, 0)}</span></label>
        <input type="range" min={0} max={1} step={0.05} value={g} aria-label="Força da geografia eleitoral" onChange={(e) => mudar((c) => ({ ...c, geografia: Number(e.target.value) }))} />
      </div>
      <p className="marca-sub dica-nivel">{`Candidatos de esquerda vão melhor onde se vota mais à esquerda, e os de direita onde se vota mais à direita (referência: ${refGeo}). O total do país continua o % de cada um.`}</p>
    </div>
  );
}

const ALVOS: [string, string][] = [['br', 'Brasil inteiro'], ...Object.entries(GRANDES_REGIOES).map(([k, r]) => [k, r.nome] as [string, string]), ...UFS_SIGLA.map((u) => [u, u.toUpperCase()] as [string, string])];

function EditorAjustes({ cen, mudar, ambito, br, regioes }: { cen: Cenario; mudar: Mudar; ambito: string; br: boolean; regioes: [string, string][] }) {
  const alvos = !br ? [['br', 'País inteiro'] as [string, string], ...regioes] : ambito === 'br' ? ALVOS : ALVOS.filter(([k]) => k === 'br' || k === ambito);
  const set = (i: number, d: Partial<AjusteSim>) => mudar((c) => ({ ...c, ajustes: c.ajustes.map((a, k) => (k === i ? { ...a, ...d } : a)) }));
  if (!cen.cands.length) return null;
  return (
    <div className="campo">
      <span className="campo-rotulo">Ajustes (pontos percentuais)</span>
      {cen.ajustes.map((a, i) => (
        <div key={i} className="sim-linha">
          <select className="select sim-sel" value={a.cand} aria-label="Candidato" onChange={(e) => set(i, { cand: Number(e.target.value) })}>
            {cen.cands.map((c, k) => <option key={k} value={k}>{c.nome}</option>)}
          </select>
          <select className="select sim-sel" value={a.alvo} aria-label="Onde" onChange={(e) => set(i, { alvo: e.target.value })}>
            {alvos.map(([k, r]) => <option key={k} value={k}>{br && k === 'br' && ambito !== 'br' ? 'Estado inteiro' : r}</option>)}
          </select>
          <input className="sim-num" type="number" min={-50} max={50} step={0.5} value={a.pp} aria-label="Pontos percentuais" onChange={(e) => set(i, { pp: Number(e.target.value) })} />
          <button type="button" className="sim-x" aria-label="Tirar o ajuste" onClick={() => mudar((c) => ({ ...c, ajustes: c.ajustes.filter((_, k) => k !== i) }))}>×</button>
        </div>
      ))}
      <button type="button" className="botao-pequeno" onClick={() => mudar((c) => ({ ...c, ajustes: [...c.ajustes, { cand: 0, alvo: 'br', pp: 2 }] }))}>+ Ajuste</button>
      <p className="marca-sub dica-nivel">{br ? 'Ex.: +5 para um candidato no Nordeste soma 5 pontos à fatia dele em cada município da região (o resto se ajusta).' : 'Ex.: +5 para um candidato numa região soma 5 pontos à fatia dele em cada área dela (o resto se ajusta).'}</p>
    </div>
  );
}

function EditorRetiradas({ cen, mudar }: { cen: Cenario; mudar: Mudar }) {
  const set = (i: number, d: Partial<RetiradaSim>) => mudar((c) => ({ ...c, retiradas: c.retiradas.map((r, k) => (k === i ? { ...r, ...d } : r)) }));
  if (cen.cands.length < 2) return null;
  return (
    <div className="campo">
      <span className="campo-rotulo">Coligações e desistências</span>
      {cen.retiradas.map((r, i) => (
        <div key={i} className="sim-linha sim-linha-quebra">
          <select className="select sim-sel" value={r.cand} aria-label="Quem sai" onChange={(e) => set(i, { cand: Number(e.target.value) })}>
            {cen.cands.map((c, k) => <option key={k} value={k}>{c.nome} sai</option>)}
          </select>
          <select className="select sim-sel" value={r.para ?? ''} aria-label="Apoia" onChange={(e) => set(i, { para: e.target.value === '' ? null : Number(e.target.value) })}>
            <option value="">sem apoio: votos repartidos</option>
            {cen.cands.map((c, k) => (k === r.cand ? null : <option key={k} value={k}>apoia {c.nome}</option>))}
          </select>
          {r.para !== null ? (
            <label className="sim-pct"><input className="sim-num" type="number" min={0} max={100} value={r.pct} onChange={(e) => set(i, { pct: Number(e.target.value) })} /> % dos votos vão para o apoiado</label>
          ) : null}
          <button type="button" className="sim-x" aria-label="Desfazer" onClick={() => mudar((c) => ({ ...c, retiradas: c.retiradas.filter((_, k) => k !== i) }))}>×</button>
        </div>
      ))}
      <button type="button" className="botao-pequeno" onClick={() => mudar((c) => ({ ...c, retiradas: [...c.retiradas, { cand: c.cands.length - 1, para: 0, pct: 70 }] }))}>+ Coligação ou desistência</button>
    </div>
  );
}

/** 2º turno simulado (ADR 0130): os dois finalistas e para onde vão os eleitores de cada eliminado */
function EditorSegundo({ cen, mudar }: { cen: Cenario; mudar: Mudar }) {
  const seg = cen.segundo;
  if (!seg || cen.cands.length < 2) return null;
  const nome = (i: number) => cen.cands[i]?.nome || '—';
  const elim = cen.cands.map((_, i) => i).filter((i) => i !== seg.a && i !== seg.b);
  const trocar = (d: Partial<{ a: number; b: number }>) => mudar((c) => {
    const a = d.a ?? seg.a, b = d.b ?? seg.b;
    return { ...c, segundo: { a, b, transf: c.cands.map((_, i) => i).filter((i) => i !== a && i !== b).map((i) => seg.transf.find((q) => q.cand === i && a === seg.a && b === seg.b) ?? transfPadrao(c, i, a, b)) } };
  });
  const setT = (i: number, d: Partial<{ a: number; b: number }>) => mudar((c) => ({ ...c, segundo: { ...seg, transf: elim.map((k) => { const q = seg.transf.find((x) => x.cand === k) ?? transfPadrao(c, k, seg.a, seg.b); return k === i ? { ...q, ...d } : q; }) } }));
  return (
    <div className="campo">
      <span className="campo-rotulo">2º turno</span>
      <div className="sim-linha">
        <select className="select sim-sel" value={seg.a} aria-label="1º finalista" onChange={(e) => trocar({ a: Number(e.target.value) })}>
          {cen.cands.map((c, k) => (k === seg.b ? null : <option key={k} value={k}>{c.nome}</option>))}
        </select>
        <span>×</span>
        <select className="select sim-sel" value={seg.b} aria-label="2º finalista" onChange={(e) => trocar({ b: Number(e.target.value) })}>
          {cen.cands.map((c, k) => (k === seg.a ? null : <option key={k} value={k}>{c.nome}</option>))}
        </select>
      </div>
      {elim.map((i) => {
        const q = seg.transf.find((x) => x.cand === i) ?? transfPadrao(cen, i, seg.a, seg.b);
        return (
          <div key={i} className="sim-linha sim-linha-quebra">
            <span className="sim-transf-nome">Eleitores de {nome(i)}</span>
            <label className="sim-pct"><input className="sim-num" type="number" min={0} max={100} value={q.a} onChange={(e) => setT(i, { a: Math.max(0, Math.min(100, Number(e.target.value))) })} /> % {nome(seg.a)}</label>
            <label className="sim-pct"><input className="sim-num" type="number" min={0} max={100} value={q.b} onChange={(e) => setT(i, { b: Math.max(0, Math.min(100, Number(e.target.value))) })} /> % {nome(seg.b)}</label>
            <small>{`${Math.max(0, 100 - q.a - q.b)}% branco, nulo ou não vota`}</small>
          </div>
        );
      })}
      <button type="button" className="botao-pequeno" onClick={() => mudar((c) => { const { segundo: _s, ...r } = c; void _s; return r; })}>Voltar ao 1º turno</button>
      <p className="marca-sub dica-nivel">Em cada área, os eleitores de quem ficou de fora se dividem entre os finalistas pelos % acima; quem votou num finalista no 1º turno repete o voto.</p>
    </div>
  );
}

function Placar({ cen, apurado, final, faixas, t, erro, total, unidade, regra, segundoTurno, rodapeBase, refGeo, vagas = 1, aoSimularSegundo }: {
  cen: Cenario; apurado: ReturnType<typeof apuradoAte> | null; final: ReturnType<typeof apuradoAte> | null; faixas: Faixas[]; t: number; erro: string | null; total: number;
  unidade: [string, string]; regra: string; segundoTurno: boolean; rodapeBase: string; refGeo: string; vagas?: number;
  aoSimularSegundo?: (a: number, b: number) => void;
}) {
  const val = apurado?.validos || 0;
  const linhas = apurado ? cen.cands.map((c, i) => ({ i, c, v: apurado.votos[i] ?? 0, cor: faixas[i]?.['50'] ?? NEUTRO['50'] })).sort((x, y) => y.v - x.v) : [];
  const fval = final?.validos || 0;
  const fl = final ? cen.cands.map((c, i) => ({ c, v: final.votos[i] ?? 0 })).filter((x) => x.v > 0).sort((x, y) => y.v - x.v) : [];
  const fim = t >= 1 && fl.length;
  // quem vence: turno único (ou já no 2º turno) leva o mais votado; senão, as regras do país para evitar o 2º turno
  const p1 = fim ? fl[0].v / fval : 0, p2 = fim && fl[1] ? fl[1].v / fval : 0;
  const venceu = fim && decidir(regra, segundoTurno, p1, p2, fl.length);
  return (
    <aside className="painel" aria-label="Placar da simulação">
      <header className="painel-topo">
        <h1 className="titulo">{t >= 1 ? 'Resultado da simulação' : 'Apurando…'}</h1>
        <p className="contexto">{`${pct(t >= 1 ? 1 : apurado?.urnas ?? 0, 2)} das urnas apuradas${apurado ? ` · ${votos(apurado.cidadesFechadas)} de ${votos(total)} ${unidade[1]} com tudo apurado` : ''}`}</p>
        <div className="sim-progresso" aria-hidden><i style={{ transform: `scaleX(${t >= 1 ? 1 : apurado?.urnas ?? 0})` }} /></div>
        {fim ? (
          <p className="sim-veredito">
            {venceu && vagas > 1 && fl[1] ? <>Eleitos: <strong>{fl[0].c.nome}</strong> ({pct(fl[0].v / fval, 2)}) e <strong>{fl[1].c.nome}</strong> ({pct(fl[1].v / fval, 2)})</>
              : venceu ? <>{regra === 'lista' ? 'Mais votado' : 'Eleito'}: <strong>{fl[0].c.nome}</strong> ({pct(fl[0].v / fval, 2)})</> : <>2º turno: <strong>{fl[0].c.nome}</strong> × <strong>{fl[1].c.nome}</strong></>}
            {cen.segundo ? <><br /><small>Simulação de 2º turno</small></> : null}
          </p>
        ) : null}
        {fim && !venceu && aoSimularSegundo ? (
          <button type="button" className="botao-pequeno" onClick={() => aoSimularSegundo(cen.cands.indexOf(fl[0].c), cen.cands.indexOf(fl[1].c))}>Simular o 2º turno</button>
        ) : null}
      </header>
      {erro ? <div className="aviso" role="alert"><p>{erro}</p></div> : null}
      {apurado ? (
        <dl className="indicadores">
          <div><dt>Votos válidos</dt><dd className="num">{votos(Math.round(val))}</dd></div>
          <div><dt>Comparecimento</dt><dd className="num">{votos(Math.round(apurado.comparecimento))}</dd></div>
        </dl>
      ) : null}
      <ul className="lista">
        {linhas.filter((l) => !cen.segundo || l.i === cen.segundo.a || l.i === cen.segundo.b).map((l) => {
          const pc = val ? l.v / val : 0;
          const ini = l.c.nome.split(' ').filter((x) => x.length > 2).map((x) => x[0]).join('').slice(0, 2).toUpperCase() || l.c.nome.slice(0, 2).toUpperCase();
          return (
            <li key={l.i}>
              <div className="linha">
                <span className="avatar num" data-digitos={ini.length} style={{ '--cor': l.cor, color: textoSobre(l.cor) } as React.CSSProperties}>{ini}</span>
                <span className="linha-info">
                  <span className="linha-nome">{l.c.nome}</span>
                  <span className="linha-meta">{l.c.partido}{cen.retiradas.some((r) => r.cand === l.i) ? ' · saiu da disputa' : ''}</span>
                </span>
                <span className="linha-num"><span className="num linha-pct">{pct(pc, 2)}</span><span className="num linha-votos">{votos(Math.round(l.v))} votos</span></span>
                <span className="barra" aria-hidden><i style={{ background: l.cor, transform: `scaleX(${Math.min(1, pc)})` }} /></span>
              </div>
            </li>
          );
        })}
      </ul>
      <footer className="rodape">
        <p>
          <span>{`Cenário simulado, não é resultado oficial. ${rodapeBase}; os ajustes somam pontos à fatia de cada candidato e as desistências passam os votos adiante.`}</span>{' '}
          <span>{`Geografia eleitoral: cada ${unidade[0]} tem uma inclinação esquerda–direita tirada de ${refGeo}, e cada candidato vai melhor onde ela combina com o lado dele, mantendo o total do país.`}</span>{' '}
          <span>As urnas chegam aos poucos, como numa apuração de verdade: as áreas pequenas aparecem de uma vez num momento sorteado e as grandes, com mais urnas, começam cedo e vão até o fim.</span>
        </p>
      </footer>
    </aside>
  );
}
