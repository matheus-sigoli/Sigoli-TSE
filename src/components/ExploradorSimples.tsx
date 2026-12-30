'use client';
/**
 * Chile e Peru, eleição presidencial (ADR 0036): o mesmo mapa do Brasil (Mapa.tsx, cores e gaveta) por região e comuna
 * (Chile) ou departamento, província e distrito (Peru). Rota /{pais}/{eleicao}; na URL: ?onde=slug (abre a região ou
 * o departamento), ?nivel=..., ?sel=ids (seleção, vírgula soma), ?foco=i e ?fv=1 (só onde venceu).
 */
import { liderDe } from '@/lib/lideres';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useId, useMemo, useRef, useState } from 'react';
import { useCoresEscolhidas, useTrocaDeCor } from './SeletorCor';
import Mapa from './Mapa';
import Carregando from './Carregando';
import SeletorPais from './SeletorPais';
import { AcoesSelecao, EscolhaUnidade, FerramentasFiltro, SeletorEstados, filtrarMalha, itensBusca, porPrefixo, resumoSoma, useModoSoma, usePreferencias, useSo, type AcaoSelecao } from './Consulta';
import { Alcas, useLarguras } from './Colunas';
import { NEUTRO, textoSobre, type Faixas, TRACO_FINO } from '@/lib/cores';
import { useArquivo } from '@/lib/dados';
import { pct, votos } from '@/lib/formato';
import {
  buscarArquivoSimples, buscarDistritosSimples, cargoDe, marcarAgregados, buscarLocaisSimples, buscarMalhaSimples, corDaAreaSimples, pontosLocais, coresSimples, somarSimples, validosDe, vencedorSimples,
  type CandidatoSimples, type EleicaoSimples, type LinhaSimples, type NivelSimples, type PaisSimples,
} from '@/lib/simples';
import { PAIS_CHILE } from '@/lib/chile';
import { PAIS_PERU } from '@/lib/peru';
import { PAIS_URUGUAI } from '@/lib/uruguai';
import { PAIS_FRANCA } from '@/lib/franca';
import { PAIS_COLOMBIA } from '@/lib/colombia';
import { PAIS_BOLIVIA } from '@/lib/bolivia';
import { PAIS_PARAGUAI } from '@/lib/paraguai';
import { PAIS_COSTARICA } from '@/lib/costarica';
import { PAIS_RUSSIA } from '@/lib/russia';
import GeradorSlide, { pastaLogo, type DadosSlide } from './GeradorSlide';
import { useForaDaSoma, zerarLinha, zerarRegistros } from '@/lib/foraDaSoma';
import ForaDaSoma, { BotaoDesmarcar } from './ForaDaSoma';
import { PAIS_JAPAO } from '@/lib/japao';
import { PAIS_ISRAEL } from '@/lib/israel';
import { PAIS_REINOUNIDO } from '@/lib/reinounido';
import { PAIS_ALEMANHA } from '@/lib/alemanha';

const VAZIO = { type: 'FeatureCollection' as const, features: [] };
const PAISES = { chile: PAIS_CHILE, peru: PAIS_PERU, uruguai: PAIS_URUGUAI, franca: PAIS_FRANCA, colombia: PAIS_COLOMBIA, bolivia: PAIS_BOLIVIA, paraguai: PAIS_PARAGUAI, costarica: PAIS_COSTARICA, japao: PAIS_JAPAO, reinounido: PAIS_REINOUNIDO, alemanha: PAIS_ALEMANHA, russia: PAIS_RUSSIA, israel: PAIS_ISRAEL };

export default function ExploradorSimples({ pais: idPais, eleicao: slug }: { pais: PaisSimples['id']; eleicao: string }) {
  const base: PaisSimples = PAISES[idPais];
  const eleicao = base.eleicoes.find((e) => e.slug === slug)!;
  // eleição com divisão própria no nível 1 (Chile até 1970: províncias da época)
  const pais: PaisSimples = useMemo(() => (eleicao.n1 ? {
    ...base, n1: eleicao.n1,
    niveis: base.niveis.map((n) => (n.obj === 'n1' && eleicao.nivelN1 ? { ...n, ...eleicao.nivelN1, id: n.id } : n)),
  } : base), [base, eleicao]);
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const ondeSlug = params.get('onde') ?? '';
  const ondeUrl = Object.entries(pais.n1).find(([, x]) => x[1] === ondeSlug)?.[0] ?? null;
  const arq = useArquivo(() => buscarArquivoSimples(pais, eleicao.slug), `${pais.id}:${eleicao.slug}`);
  // candidatos desmarcados (ADR 0066): zerados em todas as linhas; as cores seguem o arquivo inteiro
  const fds = useForaDaSoma(`${pais.id}:${eleicao.slug}`);
  const aBruto = arq.dados;
  marcarAgregados(aBruto);
  const a = useMemo(() => (aBruto && fds.fora.size ? {
    ...aBruto, nac: zerarLinha(aBruto.nac, fds.fora, 4), n1: zerarRegistros(aBruto.n1, fds.fora, 4), n2: zerarRegistros(aBruto.n2, fds.fora, 4),
    n3: zerarRegistros(aBruto.n3, fds.fora, 4), ext: aBruto.ext && zerarLinha(aBruto.ext, fds.fora, 4),
  } : aBruto), [aBruto, fds.fora]);
  // níveis que esta eleição tem (no Peru, até 2016 só há departamentos); no recorte não há o nível 1
  const temNivel = (n: NivelSimples) => n.obj === 'lv' || n.obj === 'bai' ? !!eleicao.locais && !!ondeUrl : n.obj === 'n1' || !a || Object.keys(a[n.obj] ?? {}).length > 0;
  const soN1 = !!a && !pais.niveis.slice(1).filter((n) => n.obj !== 'lv' && n.obj !== 'bai').some(temNivel);
  const n2 = pais.niveis.find((x) => x.obj === 'n2');
  const n3 = pais.niveis.find((x) => x.obj === 'n3');
  const onde = soN1 ? null : ondeUrl;
  const niveisAqui = (onde ? pais.niveis.filter((n) => n.obj !== 'n1') : pais.niveis).filter(temNivel);
  const nivel: NivelSimples = niveisAqui.find((n) => n.id === params.get('nivel')) ?? niveisAqui[0];
  const selecao = useMemo(() => (params.get('sel') ?? '').split(',').filter(Boolean), [params]);
  const focoParam = params.get('foco');
  const foco = focoParam !== null && /^\d+$/.test(focoParam) ? Number(focoParam) : null;
  const focoSoVitorias = params.get('fv') === '1';

  const atualizar = useCallback((mud: Record<string, string | null>) => {
    const q = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(mud)) { if (v === null || v === '') q.delete(k); else q.set(k, v); }
    const s = q.toString();
    router.replace(`${pathname}${s ? `?${s}` : ''}`, { scroll: false });
  }, [params, pathname, router]);
  const hrefDe = useCallback((e: EleicaoSimples, o: string | null = onde, nv: string | null = null) => {
    const q = new URLSearchParams();
    if (o) q.set('onde', pais.n1[o][1]);
    const lista = o ? pais.niveis.filter((n) => n.obj !== 'n1') : pais.niveis;
    const n = nv ?? (o === onde ? nivel.id : null);
    if (n && n !== lista[0].id) q.set('nivel', n);
    const s = q.toString();
    return `/${pais.id}/${e.slug}${s ? `?${s}` : ''}`;
  }, [onde, nivel.id, pais]);

  const pref = usePreferencias();
  const daltonico = pref.daltonico;
  const [modoSoma, alternarSoma] = useModoSoma();
  // ?so=ids: só as áreas de dentro das escolhidas (ex.: os distritos de duas províncias)
  const so = useSo(params);

  const malhaArq = useArquivo(() => buscarMalhaSimples(pais, onde, eleicao.malha), `${pais.id}-malha:${eleicao.malha ?? ''}:${onde ?? 'pais'}`);
  // locais de votação (ADR 0049): pontos sobre as comunas, só dentro de um nível 1
  const ehLocais = (nivel.obj === 'lv' || nivel.obj === 'bai') && !!onde;
  const ehBairros = nivel.obj === 'bai' && !!onde;
  const distArq = useArquivo(ehBairros ? () => buscarDistritosSimples(pais, onde!) : null, `${pais.id}-bai:${ehBairros ? onde : ''}`);
  const locaisArq = useArquivo(ehLocais ? () => buscarLocaisSimples(pais, eleicao.slug, onde!) : null, `${pais.id}-lv:${ehLocais ? `${eleicao.slug}:${onde}` : ''}`);
  const lvBruto = ehLocais ? locaisArq.dados : null;
  const lv = useMemo(() => (lvBruto && fds.fora.size ? { ...lvBruto, lv: zerarRegistros(lvBruto.lv, fds.fora, 4), bai: zerarRegistros(lvBruto.bai, fds.fora, 4) } : lvBruto), [lvBruto, fds.fora]);
  const pontos = useMemo(() => (lv ? pontosLocais(lv) : null), [lv]);
  const { larguras, mudar: mudarLargura } = useLarguras();
  const n = a?.cands.length ?? 0;
  const coresEsc = useCoresEscolhidas();
  const cores = useMemo(() => (aBruto ? coresSimples(pais, aBruto, daltonico) : []), [aBruto, daltonico, pais, coresEsc.versao]); // eslint-disable-line react-hooks/exhaustive-deps
  const troca = useTrocaDeCor(cores, daltonico, coresEsc, { nome: pais.nome, rotulos: aBruto?.cands.map((c) => (c.s && c.s !== c.n ? `${c.s} (${c.n})` : c.n)) ?? [] });

  const malha = useMemo(() => {
    const m = malhaArq.dados;
    if (!m) return null;
    // locais: as comunas ficam de fundo (cinza, com as divisas), os locais são os círculos
    if (nivel.obj === 'lv') return { municipios: VAZIO, linhas: m.n3, bbox: m.bbox };
    // distritos (bairros): só os que têm local de votação; comunas de fundo e como divisas
    if (nivel.obj === 'bai') {
      const d = distArq.dados;
      if (!d) return null;
      return { municipios: { type: 'FeatureCollection' as const, features: d.features.filter((f) => lv?.bai?.[String(f.id)]) }, linhas: m.n3, bbox: m.bbox };
    }
    const areas = nivel.obj === 'n1' ? m.n1 : nivel.obj === 'n2' ? m.n2 ?? VAZIO : m.n3;
    // linhas: o nível de cima (no país, as regiões; no recorte, as províncias quando houver)
    const linhas = nivel.obj === 'n3' ? (onde ? m.n2 ?? VAZIO : m.n2 ?? m.n1) : nivel.obj === 'n2' && !onde ? m.n1 : VAZIO;
    const dentro = porPrefixo(so);
    return filtrarMalha({ municipios: areas, linhas, bbox: m.bbox }, so, (f) => dentro(String(f.id)),
      (f) => !!so && [...so].some((x) => x.startsWith(String(f.id)) || String(f.id).startsWith(x)));
  }, [malhaArq.dados, nivel.obj, onde, so, distArq.dados, lv]);

  const totalDe = useCallback((id: string): LinhaSimples | null => {
    if (!a) return null;
    if (nivel.obj === 'lv') return lv?.lv[id] ?? null;
    if (nivel.obj === 'bai') return lv?.bai?.[id] ?? null;
    const t = a[nivel.obj];
    return t?.[id] ?? (nivel.obj === 'n1' && a.alias?.[id] ? t?.[a.alias[id]] ?? null : null);
  }, [a, nivel.obj, lv]);
  const comunaDoBai = (id: string) => (id.includes('_') ? id.split('_')[0] : id.slice(0, 5));
  const nomeArea = useCallback((id: string) => (nivel.obj === 'n1' ? pais.n1[id]?.[0] ?? id : nivel.obj === 'lv' ? lv?.nomes[id] ?? id
    : nivel.obj === 'bai' ? lv?.nomesBai?.[id] || (id.includes('_') ? `Bureau ${Number(id.split('_')[1])}` : `Distrito ${Number(id.slice(5))}`) : a?.nomes[id] ?? id), [nivel.obj, pais, a, lv]);
  // o que se pinta e se conta no mapa: as áreas do nível ou, nos locais, os pontos
  const feicoes = useMemo(() => (nivel.obj === 'lv' ? pontos?.features ?? [] : malha?.municipios.features ?? []), [nivel.obj, pontos, malha]);

  const coresMapa = useMemo(() => {
    if (!malha || !a || !cores.length) return null;
    const m = new Map<string, string>();
    for (const f of feicoes) {
      const c = corDaAreaSimples(totalDe(String(f.id)), cores, foco, focoSoVitorias);
      if (c) m.set(String(f.id), c);
    }
    return m;
  }, [malha, a, totalDe, cores, foco, focoSoVitorias, feicoes]);
  const vitorias = useMemo(() => {
    const r = new Array<number>(n).fill(0);
    for (const f of feicoes) {
      const t = totalDe(String(f.id));
      if (!t) continue;
      const iv = vencedorSimples(t);
      if (iv >= 0) r[iv]++;
    }
    return r;
  }, [feicoes, totalDe, n]);

  const total = useMemo<LinhaSimples | null>(() => {
    if (!a) return null;
    if (selecao.length) return somarSimples(selecao.map(totalDe).filter((t): t is LinhaSimples => !!t), n);
    if (so && malha && nivel.obj !== 'lv') return somarSimples(malha.municipios.features.map((f) => totalDe(String(f.id))).filter((t): t is LinhaSimples => !!t), n);
    if (!onde) return a.nac;
    return a.n1[onde] ?? null;
  }, [a, selecao, totalDe, onde, n, so, malha, nivel.obj]);

  const un = nivel.un;
  // nome de um código de qualquer nível (2 dígitos: nível 1; os outros, pelo arquivo)
  const nomeDe = useCallback((id: string) => (id.length === 2 ? pais.n1[id]?.[0] ?? id : a?.nomes[id] ?? id), [pais, a]);
  const nivelDeSo = so ? pais.niveis.find((x) => x.obj === ([...so][0].length === 2 ? 'n1' : pais.niveis.some((y) => y.obj === 'n2') && (a?.n2?.[[...so][0]] || [...so][0].length === 4) ? 'n2' : 'n3')) : null;
  // slide 1920 × 1080 (ADR 0067): o resultado da tela, os dois primeiros em destaque
  const [slide, setSlide] = useState<{ dados: DadosSlide; mapa: { svg: string; w: number; h: number } | null } | null>(null);
  const dadosSlide = (): DadosSlide => {
    const t = total!, val = validosDe(t) || 1, todo = !onde && !selecao.length;
    const doisTurnos = irmas.some((e) => e.turno === 2);
    const ordem = a!.cands.map((c, i) => ({ c, i, v: t[4 + i] ?? 0 })).filter((x) => !fds.fora.has(x.i) && x.v > 0).sort((x, y) => y.v - x.v);
    return {
      ano: String(eleicao.ano),
      turno: doisTurnos ? (eleicao.turno === 2 ? 'Segundo turno' : 'Primeiro turno') : /turno único/i.test(eleicao.rotulo) ? '' : eleicao.rotulo,
      pais: pais.pasta, local: titulo, tipo: cargo.titulo, arquivo: `sigoli-${pais.id}-${eleicao.slug}`,
      cands: ordem.map((x, k) => ({
        ...((ld) => (ld ? { nome: ld, vice: x.c.n } : { nome: x.c.n.replace(/\s*\(.*\)\s*$/, '') }))(liderDe(pais.pasta, eleicao.slug, x.c.k)), partido: x.c.s || x.c.n, logo: pastaLogo(x.c.s || x.c.k), pct: x.v / val, votos: x.v, cor: cores[x.i]?.['50'] ?? NEUTRO['50'],
        vitorias: todo && vitorias?.[x.i] ? `Vencedor em ${votos(vitorias[x.i])} ${vitorias[x.i] === 1 ? un[0] : un[1]}` : undefined,
        eleito: todo && eleicao.turno === 2 && k === 0, segundoTurno: todo && doisTurnos && eleicao.turno === 1 && k < 2,
      })),
    };
  };
  const titulo = selecao.length === 1 ? nomeArea(selecao[0])
    : selecao.length > 1 ? `${selecao.length} ${un[1]} ${nivel.fem ? 'somadas' : 'somados'}`
      : so ? (so.size === 1 ? nomeDe([...so][0]) : `${so.size} ${nivelDeSo?.un[1] ?? 'áreas'} ${nivelDeSo?.fem ? 'escolhidas' : 'escolhidos'}`)
        : onde ? pais.n1[onde][0] : pais.nome;
  const resumo = selecao.length > 1 ? resumoSoma(selecao.map(nomeArea), modoSoma)
    : !selecao.length && so && so.size > 1 ? [...so].map(nomeDe).join(' + ') : null;
  // atalhos: as áreas escolhidas vistas num nível mais fino (só elas no mapa); ou voltar a todas
  const acoes = useMemo<AcaoSelecao[]>(() => {
    const r: AcaoSelecao[] = [];
    const finos = niveisAqui.slice(niveisAqui.indexOf(nivel) + 1);
    if (selecao.length && !soN1) {
      for (const f of finos) {
        r.push({
          rotulo: selecao.length === 1 ? `Ver ${nivel.fem ? 'esta' : 'este'} ${un[0]} por ${f.rotulo.toLowerCase()}` : `Ver ${nivel.fem ? 'estas' : 'estes'} ${selecao.length} ${un[1]} por ${f.rotulo.toLowerCase()}`,
          detalhe: `só ${selecao.length === 1 ? (nivel.fem ? 'ela' : 'ele') : (nivel.fem ? 'elas' : 'eles')} no mapa, somados no painel`,
          acao: () => atualizar({ so: selecao.join(','), sel: null, nivel: f.id === niveisAqui[0].id ? null : f.id }),
        });
      }
    }
    if (so) r.push({ rotulo: `Mostrar ${nivel.fem ? 'todas as' : 'todos os'} ${un[1]}`, detalhe: `agora: só ${so.size === 1 ? 'dentro de ' + nomeDe([...so][0]) : `dentro de ${so.size} áreas`}`, acao: () => atualizar({ so: null, sel: null }) });
    return r;
  }, [selecao, soN1, niveisAqui, nivel, un, atualizar, so, nomeDe]);
  // consulta em todo o país (como a busca de município do Brasil): as áreas do mapa e, de qualquer nível, todo
  // departamento/região, província e município/comuna do arquivo da eleição; escolher fora do mapa abre o lugar
  const naTela = useMemo(() => new Set(feicoes.map((f) => String(f.id))), [feicoes]);
  const itens = useMemo(() => {
    if (!malha || !a) return null;
    const lista: [string, string, string][] = feicoes.map((f) => {
      const id = String(f.id);
      return [id, nomeArea(id), nivel.obj === 'n1' ? pais.nome : nivel.obj === 'lv' ? `Local · ${a.nomes[lv?.com[id] ?? ''] ?? ''}`
        : nivel.obj === 'bai' ? `${nivel.un[0][0].toUpperCase() + nivel.un[0].slice(1)} · ${a.nomes[comunaDoBai(id)] ?? ''}` : pais.n1[id.slice(0, 2)]?.[0] ?? ''];
    });
    const rot = (obj: NivelSimples['obj']) => pais.niveis.find((n) => n.obj === obj)?.un[0] ?? '';
    const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
    for (const [id, n] of Object.entries(pais.n1)) if (!naTela.has(id)) lista.push([id, n[0], cap(rot('n1'))]);
    for (const obj of ['n2', 'n3'] as const) {
      for (const id of Object.keys(a[obj] ?? {})) {
        if (naTela.has(id) || !pais.n1[id.slice(0, 2)]) continue;
        lista.push([id, a.nomes[id] ?? id, `${cap(rot(obj))} · ${pais.n1[id.slice(0, 2)][0]}`]);
      }
    }
    return itensBusca(lista);
  }, [malha, a, feicoes, naTela, nomeArea, nivel.obj, pais, lv]);
  const contexto = selecao.length === 1 && (nivel.obj === 'lv' || nivel.obj === 'bai') ? `${a?.nomes[nivel.obj === 'bai' ? comunaDoBai(selecao[0]) : lv?.com[selecao[0]] ?? ''] ?? ''}, ${pais.n1[selecao[0].slice(0, 2)]?.[0] ?? ''}`
    : selecao.length === 1 && nivel.obj !== 'n1' ? pais.n1[selecao[0].slice(0, 2)]?.[0] ?? null : null;
  const trilha: { rotulo: string; href?: string; acao?: () => void }[] = [];
  if (onde) trilha.push({ rotulo: pais.nome, href: hrefDe(eleicao, null, pais.niveis[0].id) });
  if (selecao.length) trilha.push({ rotulo: onde ? pais.n1[onde][0] : pais.nome, acao: () => atualizar({ sel: null }) });

  const aoSelecionar = useCallback((id: string | null, somar?: boolean) => {
    if (!id) return atualizar({ sel: null });
    if (somar || modoSoma) {
      const s = new Set(selecao);
      if (s.has(id)) s.delete(id); else s.add(id);
      return atualizar({ sel: [...s].join(',') || null });
    }
    atualizar({ sel: selecao.length === 1 && selecao[0] === id ? null : id });
  }, [selecao, atualizar, modoSoma]);
  const aoAbrir = useCallback((id: string) => {
    if (soN1) return;
    const r = id.slice(0, 2);
    if (r === onde || !pais.n1[r]) return;
    const q = new URLSearchParams({ onde: pais.n1[r][1] });
    if (nivel.obj !== 'n1') { q.set('sel', id); if (nivel.id !== pais.niveis[1].id) q.set('nivel', nivel.id); }
    if (foco !== null) q.set('foco', String(foco));
    router.push(`/${pais.id}/${eleicao.slug}?${q.toString()}`, { scroll: false });
  }, [onde, pais, nivel, foco, router, eleicao.slug, soN1]);
  const consultar = useCallback((id: string) => {
    if (naTela.has(id)) return aoSelecionar(id);
    const n1 = id.slice(0, 2);
    if (!pais.n1[n1]) return;
    const obj = id.length <= 2 ? 'n1' : a?.n3?.[id] ? 'n3' : 'n2';
    const q = new URLSearchParams();
    if (obj === 'n1' && soN1) q.set('sel', id);
    else {
      q.set('onde', pais.n1[n1][1]);
      const nv = pais.niveis.find((n) => n.obj === obj);
      if (obj !== 'n1' && nv) {
        q.set('sel', id);
        if (nv.id !== pais.niveis[1]?.id) q.set('nivel', nv.id);
      }
    }
    if (foco !== null) q.set('foco', String(foco));
    router.push(`/${pais.id}/${eleicao.slug}?${q.toString()}`, { scroll: false });
  }, [naTela, pais, a, soN1, foco, router, eleicao.slug, aoSelecionar]);
  const descrever = useCallback((id: string) => {
    const t = totalDe(id);
    const nome = nomeArea(id);
    const tit = nivel.obj === 'lv' ? `${nome} (${a?.nomes[lv?.com[id] ?? ''] ?? ''})`
      : nivel.obj === 'bai' ? `${nome} (${a?.nomes[comunaDoBai(id)] ?? ''})`
      : nivel.obj !== 'n1' && !onde ? `${nome} (${pais.n1[id.slice(0, 2)]?.[0] ?? ''})` : nome;
    const val = t ? validosDe(t) : 0;
    if (!t || !val || !a) return { titulo: tit, linha: 'Sem dado desta eleição' };
    const i = foco ?? vencedorSimples(t);
    return { titulo: tit, linha: `${a.cands[i]?.n ?? '–'}: ${pct((t[4 + i] ?? 0) / val, 1)}` };
  }, [totalDe, nomeArea, nivel.obj, onde, pais, a, foco, lv]);

  const carregando = arq.carregando || malhaArq.carregando || !malha || (ehLocais && locaisArq.carregando) || (ehBairros && distArq.carregando);
  const erro = arq.erro || malhaArq.erro || (ehLocais && locaisArq.erro) || (ehBairros && distArq.erro);
  const idOnde = useId();
  const idEleicao = useId();
  // tipos de eleição (França): o seletor de ano e os turnos ficam dentro do tipo escolhido
  const mesmoCargo = (e: EleicaoSimples) => (e.cargo ?? 'presidente') === (eleicao.cargo ?? 'presidente');
  const cargos = [...new Set(pais.eleicoes.map((e) => e.cargo ?? 'presidente'))];
  const anos = [...new Set(pais.eleicoes.filter(mesmoCargo).map((e) => e.ano))];
  const irmas = pais.eleicoes.filter((e) => e.ano === eleicao.ano && mesmoCargo(e)).sort((x, y) => x.turno - y.turno);
  const cargo = cargoDe(pais, eleicao);

  return (
    <div className="app" style={{ '--col-esq': `${larguras.esq}px`, '--col-dir': `${larguras.dir}px` } as React.CSSProperties}>
      <Alcas larguras={larguras} mudar={mudarLargura} />
      <aside className="filtros" aria-label="Filtros">
        <div className="bloco-marca">
          <Link href={`/#${pais.id}`} className="marca" aria-label="Sigoli.TSE, página inicial"><b>Sigoli</b><span>.TSE</span></Link>
          <p className="marca-sub">{pais.nome} · {cargo.marca}, até {pais.niveis[pais.niveis.length - 1].fem ? 'a' : 'o'} {pais.niveis[pais.niveis.length - 1].un[0]}</p>
        </div>
        <SeletorPais atual={pais.id} />
        <div className="campo campo-ano">
          <label htmlFor={idEleicao} className="campo-rotulo">Eleição</label>
          <select id={idEleicao} className="select" value={irmas[0].slug}
            onChange={(e) => router.push(hrefDe(pais.eleicoes.find((x) => x.slug === e.target.value)!), { scroll: false })}>
            {anos.map((ano) => { const e = pais.eleicoes.find((x) => x.ano === ano && x.turno === 1 && mesmoCargo(x)) ?? pais.eleicoes.find((x) => x.ano === ano && mesmoCargo(x))!; return <option key={ano} value={e.slug}>{ano}</option>; })}
          </select>
        </div>
        <div className="campo campo-onde">
          <label htmlFor={idOnde}>Onde</label>
          <select id={idOnde} className="select" value={onde ?? 'pais'} disabled={soN1}
            onChange={(e) => router.push(hrefDe(eleicao, e.target.value === 'pais' ? null : e.target.value, e.target.value === 'pais' ? pais.niveis[0].id : pais.niveis[1].id), { scroll: false })}>
            <option value="pais">{pais.nome}</option>
            {Object.entries(pais.n1).sort((x, y) => x[1][0].localeCompare(y[1][0], 'es')).map(([k, x]) => <option key={k} value={k}>{x[0]}</option>)}
          </select>
          {onde && a && n2 && n3 && temNivel(n2) ? (
            <EscolhaUnidade rotulo={n2.un[0][0].toUpperCase() + n2.un[0].slice(1)} todos={`${n2.fem ? 'Todas as' : 'Todos os'} ${n2.un[1]}`}
              itens={Object.entries(a.nomes).filter(([id]) => id.length === 4 && id.startsWith(onde))}
              valor={so && so.size === 1 && [...so][0].length === 4 ? [...so][0] : ''}
              aoEscolher={(id) => atualizar({ so: id, sel: null, nivel: id && temNivel(n3) ? n3.id : n2.id })} />
          ) : null}
          {!onde && !soN1 && n3 && temNivel(n3) ? (
            <SeletorEstados rotulo={pais.niveis[0].fem ? `Várias ${pais.niveis[0].un[1]} juntas` : `Vários ${pais.niveis[0].un[1]} juntos`} nivelFino={n3.un[0]}
              itens={Object.entries(pais.n1).map(([k, x]) => [k, x[0]] as [string, string])}
              valor={so && [...so].every((x) => x.length === 2) ? so : null}
              aoAplicar={(ids) => atualizar({ so: ids ? ids.join(',') : null, sel: null, nivel: ids ? n3.id : null })} />
          ) : null}
        </div>
        <div className="campo campo-nivel">
          <span className="campo-rotulo">Ver por</span>
          <div className="segmentado nivel" role="group" aria-label="Ver por">
            {niveisAqui.map((nv, i) => (
              <button key={nv.id} aria-pressed={nivel.id === nv.id} onClick={() => atualizar({ nivel: i ? nv.id : null, sel: null })}>{nv.rotulo}</button>
            ))}
          </div>
          <p className="marca-sub dica-nivel" style={{ marginTop: 6 }}>
            {nivel.obj === 'lv' ? 'Clique num local (círculo, do tamanho do eleitorado) para ver o resultado; shift + clique soma vários.' : 'Clique numa área para ver o resultado; shift + clique soma várias.'}{onde || soN1 ? '' : ` Dois cliques abrem ${pais.niveis[0].fem ? 'a' : 'o'} ${pais.niveis[0].un[0]}.`}
            {soN1 ? ` Nesta eleição a fonte só traz o resultado por ${pais.niveis[0].un[0]}.` : ''}
          </p>
        </div>
        {a && foco === null ? (
          <div className="campo legenda-bloco">
            <span className="campo-rotulo">Vencedor {nivel.fem ? 'na' : 'no'} {un[0]}</span>
            <div className="legenda">
              {a.cands.map((c, i) => (vitorias[i] ? <div key={c.k} className="legenda-item"><i style={{ background: cores[i]['50'] }} /><span>{c.n}</span></div> : null))}
            </div>
            <p className="marca-sub" style={{ marginTop: 8 }}>Tom mais escuro: vitória com mais votos (de 10% em 10%).</p>
          </div>
        ) : null}
        <FerramentasFiltro
          modoSoma={modoSoma} aoAlternarSoma={alternarSoma} unidades={un[1]} preferencias={pref}
          busca={{
            rotulo: 'Consultar',
            placeholder: `${pais.niveis.map((n) => n.un[0]).filter((x, i, l) => l.indexOf(x) === i).slice(-3).map((x, i) => (i ? x : x.charAt(0).toUpperCase() + x.slice(1))).join(', ')}…`,
            itens, vazio: 'Nada com esse nome', aoEscolher: consultar,
          }}
        />
      </aside>

      <main className="mapa" aria-label={`Mapa da eleição presidencial de ${eleicao.ano} — ${titulo}`}>
        {malha ? (
          <Mapa
            chave={`${pais.id}:${onde ?? 'pais'}:${nivel.id}:${so ? [...so].join(',') : ''}`}
            malha={malha}
            fundo={nivel.obj === 'lv' || nivel.obj === 'bai' ? malhaArq.dados?.n3 ?? null : null}
            pontos={nivel.obj === 'lv' ? pontos : null}
            cores={coresMapa}
            selecionado={selecao.length === 1 ? selecao[0] : null}
            selecionados={selecao.length > 1 ? selecao : undefined}
            destaque={null}
            mundo={false}
            aoSelecionar={aoSelecionar}
            aoAbrir={aoAbrir}
            descrever={descrever}
            nomeArquivo={`sigoli-${pais.id}-${eleicao.slug}${onde ? `-${pais.n1[onde][1]}` : ''}-${nivel.id}`}
            aoSlide={total && a ? (m) => setSlide({ mapa: m, dados: dadosSlide() }) : undefined}
            tracoArea={(pais.id === 'peru' && nivel.obj === 'n3') || nivel.obj === 'lv' || nivel.obj === 'bai' ? TRACO_FINO : undefined}
          />
        ) : null}
        {carregando && !erro ? <Carregando texto={`Carregando a eleição de ${eleicao.ano}…`} /> : null}
        <p className="creditos-mapa">{pais.creditoMapa}</p>
      </main>
      {slide ? <GeradorSlide dados={slide.dados} mapa={slide.mapa} aoFechar={() => setSlide(null)} /> : null}

      <PainelSimples
        troca={troca}
        pais={pais} titulo={titulo} trilha={trilha} contexto={contexto} eleicao={eleicao} total={total} cands={a?.cands ?? []} cores={cores}
        vitorias={selecao.length ? null : vitorias} un={un} foco={foco} focoSoVitorias={focoSoVitorias}
        aoFocar={(i) => atualizar({ foco: i === null || i === foco ? null : String(i) })}
        aoMudarFocoSoVitorias={(v) => atualizar({ fv: v ? '1' : null })}
        ext={!onde && !selecao.length ? a?.ext ?? null : null} erro={!!erro}
        aoAbrirN1={selecao.length === 1 && nivel.obj === 'n1' && !soN1 ? () => aoAbrir(selecao[0]) : undefined}
        acoes={acoes} resumo={resumo} fora={fds.fora} aoDesmarcar={(i) => { if (foco === i) atualizar({ foco: null }); fds.alternar(i); }} aoLimparFora={fds.limpar}
        abas={cargos.map((c) => {
          const doTipo = pais.eleicoes.filter((e) => (e.cargo ?? 'presidente') === c);
          const alvo = doTipo.find((e) => e.ano === eleicao.ano && e.turno === eleicao.turno) ?? doTipo.find((e) => e.ano === eleicao.ano) ?? doTipo[0];
          return { rotulo: pais.cargos?.[c]?.marca ?? 'Presidente', href: hrefDe(alvo), atual: (eleicao.cargo ?? 'presidente') === c };
        })}
        turnos={irmas.length > 1 ? irmas.map((e) => ({ rotulo: e.rotulo, href: hrefDe(e), atual: e.slug === eleicao.slug })) : []}
      />
    </div>
  );
}

function PainelSimples(p: {
  troca: { botao: (i: number, nome: string, partido: string) => React.ReactNode; seletor: React.ReactNode };
  pais: PaisSimples; titulo: string; trilha: { rotulo: string; href?: string; acao?: () => void }[]; contexto: string | null;
  eleicao: EleicaoSimples; total: LinhaSimples | null; cands: CandidatoSimples[]; cores: Faixas[];
  vitorias: number[] | null; un: [string, string]; foco: number | null; focoSoVitorias: boolean;
  aoFocar: (i: number | null) => void; aoMudarFocoSoVitorias: (v: boolean) => void;
  ext: LinhaSimples | null; erro: boolean; aoAbrirN1?: () => void; acoes: AcaoSelecao[]; resumo: string | null;
  fora: Set<number>; aoDesmarcar: (i: number) => void; aoLimparFora: () => void;
  /** abas de cargo e turnos no topo do painel, como no Brasil */
  abas: { rotulo: string; href: string; atual: boolean }[]; turnos: { rotulo: string; href: string; atual: boolean }[];
}) {
  const [aberta, setAberta] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const inicio = useRef<{ y: number; aberta: boolean } | null>(null);
  const aoApertar = (e: React.PointerEvent) => { inicio.current = { y: e.clientY, aberta }; setArrastando(true); (e.target as HTMLElement).setPointerCapture(e.pointerId); };
  const aoMover = (e: React.PointerEvent) => {
    if (!inicio.current || !ref.current) return;
    const dy = e.clientY - inicio.current.y;
    const espiada = parseFloat(getComputedStyle(ref.current).getPropertyValue('--espiada')) || 300;
    const base = inicio.current.aberta ? 0 : ref.current.offsetHeight - espiada;
    ref.current.style.transform = `translateY(${Math.max(0, base + dy)}px)`;
  };
  const aoSoltar = (e: React.PointerEvent) => {
    if (!inicio.current || !ref.current) return;
    const dy = e.clientY - inicio.current.y;
    ref.current.style.transform = '';
    setArrastando(false);
    setAberta(Math.abs(dy) < 6 ? !inicio.current.aberta : dy < 0);
    inicio.current = null;
  };
  const t = p.total;
  const val = t ? validosDe(t) : 0;
  const linhas = t ? p.cands.map((c, i) => ({ i, c, v: t[4 + i] ?? 0, cor: p.cores[i]?.['50'] ?? NEUTRO['50'] })).filter((l) => !p.fora.has(l.i)).sort((x, y) => y.v - x.v) : [];
  const nivel1 = p.pais.niveis[0];
  return (
    <aside ref={ref} className="painel" aria-label="Resultados" data-aberta={aberta} data-arrastando={arrastando}>
      <button className="puxador" aria-label={aberta ? 'Recolher resultados' : 'Expandir resultados'} aria-expanded={aberta}
        onPointerDown={aoApertar} onPointerMove={aoMover} onPointerUp={aoSoltar}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setAberta((a) => !a)} />
      <nav className="abas" aria-label="Cargo">
        {p.abas.map((x) => <Link key={x.rotulo} href={x.href} scroll={false} prefetch={false} aria-current={x.atual ? 'page' : undefined}>{x.rotulo}</Link>)}
      </nav>
      <header className="painel-topo">
        {p.trilha.length ? (
          <nav className="trilha" aria-label="Voltar para">
            {p.trilha.map((x, i) => (
              <span key={x.rotulo + i}>{i > 0 ? ' / ' : null}{x.href ? <Link href={x.href} scroll={false}>{x.rotulo}</Link> : <button onClick={x.acao}>{x.rotulo}</button>}</span>
            ))}
          </nav>
        ) : null}
        <h1 className="titulo">{p.titulo}</h1>
        {p.contexto ? <p className="contexto">{p.contexto}</p> : null}
        {p.resumo ? <p className="contexto">{p.resumo}</p> : null}
        {p.aoAbrirN1 ? (
          <button type="button" className="abrir-cidade" onClick={p.aoAbrirN1}>Abrir {nivel1.fem ? 'a' : 'o'} {nivel1.un[0]}<span>{p.pais.niveis.slice(1).map((x) => x.un[1]).join(' e ')}</span></button>
        ) : null}
        <AcoesSelecao acoes={p.acoes} />
        <p className="subtitulo">{cargoDe(p.pais, p.eleicao).titulo}{p.turnos.length && p.turnos.some((x) => /º turno|Balotaje/.test(x.rotulo)) ? `, ${p.eleicao.turno}º turno` : ''}, {p.eleicao.data}. {p.pais.baseTexto}</p>
        {p.turnos.length ? (
          <div className="segmentado" role="group" aria-label="Turno">
            {p.turnos.map((x) => <Link key={x.href} href={x.href} scroll={false} prefetch={false} aria-current={x.atual ? 'page' : undefined}>{x.rotulo}</Link>)}
          </div>
        ) : null}
      </header>

      {p.erro ? <div className="aviso" role="alert"><p>Não foi possível carregar os resultados.</p><p>Verifique sua conexão e recarregue a página.</p></div> : null}

      {t ? (
        <dl className="indicadores">
          {/* como no Brasil: comparecimento e abstenção sobre o eleitorado; sem eleitorado, o número de votantes */}
          {t[0] && t[1] ? <>
            <div><dt>Comparecimento</dt><dd className="num">{pct(t[1] / t[0], 1)}</dd></div>
            <div><dt>Abstenção</dt><dd className="num">{pct(1 - t[1] / t[0], 1)}</dd></div>
          </> : <div><dt>Votantes</dt><dd className="num">{votos(t[1] || val)}</dd></div>}
          {/* fontes que juntam brancos e nulos (França até 2012): um número só, como no Brasil */}
          {!t[2] && !t[3] ? null : p.pais.semBrancos ? <div><dt>Nulos</dt><dd className="num">{t[1] ? pct(t[3] / t[1], 1) : '–'}</dd></div> : t[2] && !t[3] ? <div><dt>Brancos e nulos</dt><dd className="num">{t[1] ? pct(t[2] / t[1], 1) : '–'}</dd></div> : <>
            <div><dt>Brancos</dt><dd className="num">{t[1] && (t[2] || t[3]) ? pct(t[2] / t[1], 1) : '–'}</dd></div>
            <div><dt>Nulos</dt><dd className="num">{t[1] && (t[2] || t[3]) ? pct(t[3] / t[1], 1) : '–'}</dd></div>
          </>}
        </dl>
      ) : null}

      <p className="dica">
        {p.foco !== null
          ? p.focoSoVitorias ? 'Mapa mostrando só onde este candidato venceu, no degradê do % dele; o resto fica cinza. Clique de novo no nome para voltar.'
            : `Mapa mostrando o % deste candidato em cada ${p.un[0]}. Clique de novo para voltar.`
          : 'Clique num candidato para ver onde ele teve mais votos.'}
      </p>
      {p.foco !== null ? (
        <div className="segmentado modo-foco" role="group" aria-label="Como mostrar o candidato no mapa" style={{ margin: '0 20px 10px' }}>
          <button type="button" aria-pressed={!p.focoSoVitorias} onClick={() => p.aoMudarFocoSoVitorias(false)}>Degradê do %</button>
          <button type="button" aria-pressed={p.focoSoVitorias} onClick={() => p.aoMudarFocoSoVitorias(true)}>Só onde venceu</button>
        </div>
      ) : null}

      <ul className="lista">
        {linhas.map((l) => {
          const pc = val ? l.v / val : 0;
          const venc = p.vitorias ? p.vitorias[l.i] : 0;
          const ini = (l.c.n.replace(/\s*\(.*\)\s*$/, '').split(/[\s-]+/).filter((x) => x.length > 2 && /^[A-Za-zÀ-ú]/.test(x)).map((x) => x[0]).join('').slice(0, 2) || l.c.n.slice(0, 2)).toUpperCase();
          return (
            <li key={l.i}>
              <button className="linha" aria-pressed={p.foco === l.i} onClick={() => p.aoFocar(l.i)}>
                <span className="avatar num" data-digitos={ini.length} style={{ '--cor': l.cor, color: textoSobre(l.cor) } as React.CSSProperties}>{ini}</span>
                <span className="linha-info">
                  <span className="linha-nome">{l.c.n}</span>
                  <span className="linha-meta">{l.c.s}</span>
                  {venc ? <span className="linha-meta linha-vitorias">Vencedor em {votos(venc)} {venc === 1 ? p.un[0] : p.un[1]}</span> : null}
                </span>
                <span className="linha-num"><span className="num linha-pct">{pct(pc, 2)}</span><span className="num linha-votos">{votos(l.v)} votos</span></span>
                <span className="barra" aria-hidden><i style={{ background: l.cor, transform: `scaleX(${Math.min(1, pc)})` }} /></span>
              </button>
              {p.troca.botao(l.i, l.c.n, l.c.s)}
              {linhas.length > 1 ? <BotaoDesmarcar nome={l.c.n} aoDesmarcar={() => p.aoDesmarcar(l.i)} /> : null}
            </li>
          );
        })}
      </ul>
      <ForaDaSoma itens={[...p.fora].map((i) => ({ i, nome: p.cands[i]?.n ?? '', cor: p.cores[i]?.['50'] ?? NEUTRO['50'] }))} aoVoltar={p.aoDesmarcar} aoLimpar={p.aoLimparFora} />
      {p.troca.seletor}

      <footer className="rodape">
        <p>
          {p.pais.fonte}{' '}
          {p.pais.links.map(([r, u], i) => <span key={u}>{i ? ' · ' : ''}<a href={u} target="_blank" rel="noreferrer">{r}</a></span>)}.
          {p.ext ? ` O total do país inclui os votos no exterior (${votos(validosDe(p.ext))} válidos), sem lugar no mapa.` : ''}
          {p.pais.notas ? ` ${p.pais.notas(p.eleicao)}` : ''}
        </p>
      </footer>
    </aside>
  );
}
