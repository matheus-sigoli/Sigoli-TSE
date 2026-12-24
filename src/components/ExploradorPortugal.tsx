'use client';
/**
 * Portugal, presidenciais e legislativas (ADR 0034): o mesmo mapa do Brasil (Mapa.tsx, cores e gaveta) por círculo,
 * concelho ou freguesia. Rota /portugal/{eleicao}; na URL: ?circulo=11 (abre o distrito ou a região autónoma),
 * ?nivel=circulos|concelhos|freguesias, ?sel=ids (seleção, vírgula soma), ?foco=i e ?fv=1 (só onde venceu).
 */
import { liderDe } from '@/lib/lideres';
import GeradorSlide, { pastaLogo, type DadosSlide } from './GeradorSlide';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useId, useMemo, useRef, useState } from 'react';
import { useCoresEscolhidas, useTrocaDeCor } from './SeletorCor';
import Mapa from './Mapa';
import SeletorPais from './SeletorPais';
import { AcoesSelecao, EscolhaUnidade, FerramentasFiltro, SeletorEstados, filtrarMalha, itensBusca, resumoSoma, useModoSoma, usePreferencias, useSo, type AcaoSelecao } from './Consulta';
import Carregando from './Carregando';
import { Alcas, useLarguras } from './Colunas';
import { NEUTRO, textoSobre, type Faixas, TRACO_FINO } from '@/lib/cores';
import { useArquivo } from '@/lib/dados';
import { pct, votos } from '@/lib/formato';
import {
  CIRCULOS_PT, ELEICOES_PT, buscarArquivoPT, buscarMalhaCirculoPT, buscarMalhaPaisPT, circuloDe, corDaAreaPT,
  coresPT, irmasPT, nomeTipoPT, somarPT, totalCompacto, type EleicaoPT, type PartidoPT, type TotalPT,
} from '@/lib/portugal';

type Nivel = 'circulos' | 'concelhos' | 'freguesias';
const VAZIO = { type: 'FeatureCollection' as const, features: [] };

export default function ExploradorPortugal({ eleicao }: { eleicao: EleicaoPT }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const cParam = params.get('circulo') ?? '';
  const circ = CIRCULOS_PT[cParam] ? cParam : null;
  const nivelParam = params.get('nivel');
  const nivel: Nivel = circ
    ? (nivelParam === 'freguesias' ? 'freguesias' : 'concelhos')
    : (nivelParam === 'concelhos' || nivelParam === 'freguesias' ? nivelParam : 'circulos');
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
  const hrefDe = useCallback((e: EleicaoPT, c: string | null = circ, nv: Nivel | null = null) => {
    const q = new URLSearchParams();
    if (c) q.set('circulo', c);
    const n = nv ?? (c === circ ? nivel : null);
    if (n && n !== (c ? 'concelhos' : 'circulos')) q.set('nivel', n);
    const s = q.toString();
    return `/portugal/${e.slug}${s ? `?${s}` : ''}`;
  }, [circ, nivel]);

  const pref = usePreferencias();
  const daltonico = pref.daltonico;
  const [modoSoma, alternarSoma] = useModoSoma();
  // ?so=ids: só as áreas de dentro das escolhidas, num nível mais fino
  const so = useSo(params);

  const arq = useArquivo(() => buscarArquivoPT(eleicao), `pt:${eleicao.slug}`);
  const pais = useArquivo(circ ? null : () => buscarMalhaPaisPT(eleicao.caop), `pt-malha:${eleicao.caop}`);
  const distrito = useArquivo(circ ? () => buscarMalhaCirculoPT(eleicao.caop, circ) : null, `pt-malha:${eleicao.caop}:${circ}`);
  const { larguras, mudar: mudarLargura } = useLarguras();
  const a = arq.dados;
  const n = a?.partidos.length ?? 0;
  const coresEsc = useCoresEscolhidas();
  const cores = useMemo(() => (a ? coresPT(a, daltonico) : []), [a, daltonico, coresEsc.versao]); // eslint-disable-line react-hooks/exhaustive-deps
  const troca = useTrocaDeCor(cores, daltonico, coresEsc, { nome: 'Portugal', rotulos: a?.partidos.map((p) => p.s || p.n) ?? [] });

  const malhaBase = useMemo(() => {
    if (!circ) {
      const m = pais.dados;
      if (!m) return null;
      if (nivel === 'circulos') return { municipios: m.circulos, linhas: VAZIO, bbox: m.bbox };
      if (nivel === 'concelhos') return { municipios: m.concelhos, linhas: m.circulos, bbox: m.bbox };
      return { municipios: m.freguesias, linhas: m.concelhos, bbox: m.bbox };
    }
    const m = distrito.dados;
    if (!m) return null;
    if (nivel === 'freguesias') return { municipios: m.freguesias, linhas: m.concelhos, bbox: m.bbox };
    return { municipios: m.concelhos, linhas: VAZIO, bbox: m.bbox };
  }, [circ, nivel, pais.dados, distrito.dados]);
  const malha = useMemo(() => (so ? filtrarMalha(malhaBase, so, (f: GeoJSON.Feature) => { const id = String(f.id); return [...so!].some((s) => (s.length === 2 ? circuloDe(id) === s : id.startsWith(s))); }, (f: GeoJSON.Feature) => { const id = String(f.id); return [...so!].some((s) => (s.length === 2 ? (id.length === 2 ? id === s : circuloDe(id) === s) : id === s)); }) : malhaBase), [malhaBase, so]);

  const nomes = useMemo(() => {
    const r = new Map<string, string>();
    const m = circ ? distrito.dados : pais.dados;
    if (!m) return r;
    for (const f of [...m.concelhos.features, ...m.freguesias.features]) r.set(String(f.id), String(f.properties?.n ?? f.id));
    return r;
  }, [circ, distrito.dados, pais.dados]);

  const totalDe = useCallback((id: string): TotalPT | null => {
    if (!a) return null;
    if (nivel === 'circulos') return a.circ[id] ?? null;
    const lin = nivel === 'concelhos' ? a.conc[id] : a.freg[id] ?? (a.herda?.[id] ? a.freg[a.herda[id]] : undefined);
    return lin ? totalCompacto(lin, n) : null;
  }, [a, nivel, n]);
  /** freguesia que ainda não existia nesta eleição (pintada com o resultado da herdeira, mas sem contar duas vezes) */
  const herdeira = useCallback((id: string) => (nivel === 'freguesias' && a && !a.freg[id] ? a.herda?.[id] ?? null : null), [a, nivel]);
  const nomeArea = useCallback((id: string) => (nivel === 'circulos' ? CIRCULOS_PT[id] ?? id : nomes.get(id) ?? id), [nivel, nomes]);

  const coresMapa = useMemo(() => {
    if (!malha || !a || !cores.length) return null;
    const m = new Map<string, string>();
    for (const f of malha.municipios.features) {
      const c = corDaAreaPT(totalDe(String(f.id)), cores, foco, focoSoVitorias);
      if (c) m.set(String(f.id), c);
    }
    return m;
  }, [malha, a, totalDe, cores, foco, focoSoVitorias]);
  const vitorias = useMemo(() => {
    const r = new Array<number>(n).fill(0);
    if (!malha) return r;
    for (const f of malha.municipios.features) {
      if (herdeira(String(f.id))) continue;
      const t = totalDe(String(f.id));
      if (!t) continue;
      let max = 0, iv = -1;
      t.v.forEach((x, i) => { if (x > max) { max = x; iv = i; } });
      if (iv >= 0) r[iv]++;
    }
    return r;
  }, [malha, totalDe, n, herdeira]);

  const total = useMemo<TotalPT | null>(() => {
    if (!a) return null;
    if (selecao.length) return somarPT(selecao.map(totalDe).filter((t): t is TotalPT => !!t), n);
    if (so && malha) return somarPT(malha.municipios.features.filter((f) => !herdeira(String(f.id))).map((f) => totalDe(String(f.id))).filter((t): t is TotalPT => !!t), n);
    if (!circ) return a.nac;
    return a.circ[circ] ?? null;
  }, [a, selecao, totalDe, circ, n, so, malha, herdeira]);

  const unidade: [string, string] = nivel === 'circulos' ? ['círculo', 'círculos'] : nivel === 'concelhos' ? ['concelho', 'concelhos'] : ['freguesia', 'freguesias'];
  const titulo0 = selecao.length === 1 ? nomeArea(selecao[0])
    : selecao.length > 1 ? `${selecao.length} ${unidade[1]} somados`.replace('freguesias somados', 'freguesias somadas')
      : circ ? CIRCULOS_PT[circ] : 'Portugal';
  const contexto = selecao.length === 1 && nivel !== 'circulos'
    ? [nivel === 'freguesias' ? nomes.get(selecao[0].slice(0, 4)) : null, CIRCULOS_PT[circuloDe(selecao[0])]].filter(Boolean).join(' · ')
    : null;
  const trilha: { rotulo: string; href?: string; acao?: () => void }[] = [];
  if (circ) trilha.push({ rotulo: 'Portugal', href: hrefDe(eleicao, null, 'circulos') });
  if (selecao.length) trilha.push({ rotulo: circ ? CIRCULOS_PT[circ] : 'Portugal', acao: () => atualizar({ sel: null }) });

  const aoSelecionar = useCallback((id0: string | null, somar?: boolean) => {
    if (!id0) return atualizar({ sel: null });
    const id = herdeira(id0) ?? id0;
    if (somar || modoSoma) {
      const s = new Set(selecao);
      if (s.has(id)) s.delete(id); else s.add(id);
      return atualizar({ sel: [...s].join(',') || null });
    }
    atualizar({ sel: selecao.length === 1 && selecao[0] === id ? null : id });
  }, [selecao, atualizar, modoSoma, herdeira]);
  const aoAbrir = useCallback((id: string) => {
    const c = nivel === 'circulos' ? id : circuloDe(id);
    if (c === circ) {
      if (nivel === 'concelhos') router.push(hrefDe(eleicao, circ, 'freguesias'), { scroll: false });
      return;
    }
    const q = new URLSearchParams({ circulo: c });
    if (nivel !== 'circulos') { q.set('sel', id); if (nivel === 'freguesias') q.set('nivel', 'freguesias'); }
    if (foco !== null) q.set('foco', String(foco));
    router.push(`/portugal/${eleicao.slug}?${q.toString()}`, { scroll: false });
  }, [nivel, circ, router, hrefDe, eleicao, foco]);
  const descrever = useCallback((id: string) => {
    const t = totalDe(id);
    const nome = nomeArea(id);
    if (!t || !t.vot || !a) return { titulo: nome, linha: 'Sem dado desta eleição' };
    let i = foco ?? -1;
    if (i < 0) { let max = -1; t.v.forEach((x, j) => { if (x > max) { max = x; i = j; } }); }
    const p = a.partidos[i];
    const h = herdeira(id);
    const linha = `${p ? (a.tipo === 'ar' ? p.s : p.n) : '–'}: ${pct((t.v[i] ?? 0) / t.vot, 1)}`;
    return { titulo: nome, linha: h ? `${linha} · ainda não existia: resultado de ${nomeArea(h)}` : linha };
  }, [totalDe, nomeArea, a, foco, herdeira]);

  const carregando = arq.carregando || (circ ? distrito.carregando : pais.carregando) || !malha;
  const erro = arq.erro || pais.erro || distrito.erro;
  const idOnde = useId();
  const idAno = useId();
  const irmas = irmasPT(eleicao);
  const anos = ELEICOES_PT.filter((e) => e.tipo === eleicao.tipo && (!e.aba || e.aba === '1ª volta'));
  const outroTipo = ELEICOES_PT.find((e) => e.tipo !== eleicao.tipo)!;
  const emig = a?.circ['60'];
  const nacional = !circ && !selecao.length;
  const lugares = a?.tipo === 'ar' && total?.m && total.m.some((x) => x > 0) && (nivel === 'circulos' || !selecao.length) ? total.m : null;

  // consulta (como no Brasil): soma, áreas escolhidas vistas num nível mais fino, busca
  const ordemNiveis = circ ? ['concelhos', 'freguesias'] : ['circulos', 'concelhos', 'freguesias'];
  const ROT: Record<string, [string, string, string, boolean]> = { circulos: ['Círculos', 'círculo', 'círculos', false], concelhos: ['Concelhos', 'concelho', 'concelhos', false], freguesias: ['Freguesias', 'freguesia', 'freguesias', true] };
  const nomeDeSo = (id: string) => (id.length === 2 ? CIRCULOS_PT[id] ?? id : nomes.get(id) ?? id);
  const titulo = !selecao.length && so ? (so.size === 1 ? nomeDeSo([...so][0]) : `${so.size} áreas escolhidas`) : titulo0;
  const resumo = selecao.length > 1 ? resumoSoma(selecao.map(nomeArea), modoSoma) : !selecao.length && so && so.size > 1 ? [...so].map(nomeDeSo).join(' + ') : null;
  const acoes: AcaoSelecao[] = [];
  if (selecao.length) {
    for (const f of ordemNiveis.slice(ordemNiveis.indexOf(nivel) + 1)) {
      const [rot, , , fem] = ROT[f];
      const [, u1, uN, femA] = ROT[nivel];
      acoes.push({
        rotulo: selecao.length === 1 ? `Ver ${femA ? 'esta' : 'este'} ${u1} por ${rot.toLowerCase()}` : `Ver ${femA ? 'estas' : 'estes'} ${selecao.length} ${uN} por ${rot.toLowerCase()}`,
        detalhe: `só ${fem ? 'as' : 'os'} de dentro no mapa, somados no painel`,
        acao: () => atualizar({ so: selecao.join(','), sel: null, nivel: f }),
      });
    }
  }
  if (so) acoes.push({ rotulo: `Mostrar ${ROT[nivel][3] ? 'todas as' : 'todos os'} ${ROT[nivel][2]}`, detalhe: `agora: só dentro de ${so.size === 1 ? nomeDeSo([...so][0]) : `${so.size} áreas`}`, acao: () => atualizar({ so: null, sel: null }) });
  // consulta: as áreas do mapa e (no país inteiro) qualquer círculo, concelho ou freguesia, que abre o círculo com ele
  const naTela = useMemo(() => new Set(malha?.municipios.features.map((f) => String(f.id)) ?? []), [malha]);
  const itens = useMemo(() => {
    if (!malha) return null;
    const lista: [string, string, string][] = malha.municipios.features.map((f) => {
      const id = String(f.id);
      return [id, nomeArea(id), nivel === 'circulos' ? 'Portugal' : CIRCULOS_PT[circuloDe(id)] ?? ''];
    });
    for (const [c, nome] of Object.entries(CIRCULOS_PT)) if (!naTela.has(c)) lista.push([c, nome, 'Círculo']);
    for (const [id, nome] of nomes) if (!naTela.has(id) && id.length > 2) lista.push([id, nome, `${id.length > 4 ? 'Freguesia' : 'Concelho'} · ${CIRCULOS_PT[circuloDe(id)] ?? ''}`]);
    return itensBusca(lista);
  }, [malha, naTela, nomeArea, nivel, nomes]);
  const consultar = useCallback((id: string) => {
    if (naTela.has(id)) return aoSelecionar(id);
    const c = id.length === 2 ? id : circuloDe(id);
    if (!CIRCULOS_PT[c]) return;
    const q = new URLSearchParams({ circulo: c });
    if (id.length > 2) { q.set('sel', id); if (id.length > 4) q.set('nivel', 'freguesias'); }
    if (foco !== null) q.set('foco', String(foco));
    router.push(`/portugal/${eleicao.slug}?${q.toString()}`, { scroll: false });
  }, [naTela, aoSelecionar, router, eleicao.slug, foco]);

  // slide 1920 × 1080 (ADR 0067)
  const [slide, setSlide] = useState<{ dados: DadosSlide; mapa: { svg: string; w: number; h: number } | null } | null>(null);
  const dadosSlide = (): DadosSlide => {
    const t = total!, base = t.vot || 1;
    return { ano: String(eleicao.ano), turno: eleicao.aba ? eleicao.aba.replace('ª volta', 'º turno') : '', pais: 'pt', local: titulo,
      tipo: eleicao.tipo === 'pr' ? 'Eleições presidenciais' : 'Eleições legislativas', arquivo: `sigoli-portugal-${eleicao.slug}`,
      legislativo: eleicao.tipo === 'ar', data: eleicao.data,
      cands: a!.partidos.map((c, i) => ({ c, i, v: t.v[i] ?? 0 })).filter((x) => x.v > 0).sort((x, y) => y.v - x.v)
        .map((x) => ({ ...((ld) => (ld ? { nome: ld, vice: x.c.n } : { nome: x.c.n }))(eleicao.tipo === 'ar' ? liderDe('pt', eleicao.ano, x.c.k) : null), partido: x.c.s, logo: pastaLogo(x.c.k || x.c.s), pct: x.v / base, votos: x.v, cor: cores[x.i]?.['50'] ?? NEUTRO['50'], ...(t.m?.[x.i] ? { cadeiras: t.m[x.i] } : {}) })) };
  };
  return (
    <div className="app" style={{ '--col-esq': `${larguras.esq}px`, '--col-dir': `${larguras.dir}px` } as React.CSSProperties}>
      <Alcas larguras={larguras} mudar={mudarLargura} />
      <aside className="filtros" aria-label="Filtros">
        <div className="bloco-marca">
          <Link href="/#portugal" className="marca" aria-label="Sigoli.TSE, página inicial"><b>Sigoli</b><span>.TSE</span></Link>
          <p className="marca-sub">Portugal · Presidenciais e legislativas, até a freguesia</p>
        </div>
        <SeletorPais atual="portugal" />
        <div className="campo campo-ano">
          <span className="campo-rotulo">Eleição</span>
          <label htmlFor={idAno} className="sr-only">Ano</label>
          <select id={idAno} className="select" value={irmas.find((x) => !x.aba || x.aba === '1ª volta')?.slug ?? eleicao.slug}
            onChange={(e) => router.push(hrefDe(ELEICOES_PT.find((x) => x.slug === e.target.value)!), { scroll: false })}>
            {anos.map((e) => <option key={e.slug} value={e.slug}>{e.ano}{e.tipo === 'ar' && e.ano === 1975 ? ' (Constituinte)' : ''} · {e.data}</option>)}
          </select>
        </div>
        <div className="campo campo-onde">
          <label htmlFor={idOnde}>Onde</label>
          <select id={idOnde} className="select" value={circ ?? 'pt'}
            onChange={(e) => router.push(hrefDe(eleicao, e.target.value === 'pt' ? null : e.target.value, e.target.value === 'pt' ? 'circulos' : 'concelhos'), { scroll: false })}>
            <option value="pt">Portugal</option>
            {Object.entries(CIRCULOS_PT).sort((x, y) => x[1].localeCompare(y[1], 'pt')).map(([k, nm]) => <option key={k} value={k}>{nm}</option>)}
          </select>
          {circ ? (
            <EscolhaUnidade rotulo="Concelho" todos="Todos os concelhos"
              itens={[...nomes].filter(([id]) => id.length === 4 && circuloDe(id) === circ)}
              valor={so && so.size === 1 && [...so][0].length === 4 ? [...so][0] : ''}
              aoEscolher={(id) => atualizar({ so: id, sel: null, nivel: id ? 'freguesias' : 'concelhos' })} />
          ) : (
            <SeletorEstados rotulo="Vários círculos juntos" nivelFino="freguesia"
              itens={Object.entries(CIRCULOS_PT).filter(([k]) => Number(k) < 80).map(([k, v]) => [k, v] as [string, string])}
              valor={so && [...so].every((x) => x.length === 2) ? so : null}
              aoAplicar={(ids) => atualizar({ so: ids ? ids.join(',') : null, sel: null, nivel: ids ? 'freguesias' : null })} />
          )}
        </div>
        <div className="campo campo-nivel">
          <span className="campo-rotulo">Ver por</span>
          <div className="segmentado nivel" role="group" aria-label="Ver por">
            {circ ? null : <button aria-pressed={nivel === 'circulos'} onClick={() => atualizar({ nivel: null, sel: null })}>Círculos</button>}
            <button aria-pressed={nivel === 'concelhos'} onClick={() => atualizar({ nivel: circ ? null : 'concelhos', sel: null })}>Concelhos</button>
            <button aria-pressed={nivel === 'freguesias'} onClick={() => atualizar({ nivel: 'freguesias', sel: null })}>Freguesias</button>
          </div>
          <p className="marca-sub dica-nivel" style={{ marginTop: 6 }}>
            Clique numa área para ver o resultado; shift + clique soma várias. Dois cliques abrem o distrito{circ ? ' (num concelho, as freguesias)' : ''}.
          </p>
        </div>
        {a && foco === null ? (
          <div className="campo legenda-bloco">
            <span className="campo-rotulo">Vencedor {nivel === 'circulos' ? 'no círculo' : nivel === 'concelhos' ? 'no concelho' : 'na freguesia'}</span>
            <div className="legenda">
              {a.partidos.map((p, i) => (vitorias[i] ? <div key={p.k} className="legenda-item"><i style={{ background: cores[i]['50'] }} /><span>{a.tipo === 'ar' ? `${p.s} — ${p.n}` : p.n}</span></div> : null))}
            </div>
            <p className="marca-sub" style={{ marginTop: 8 }}>Tom mais escuro: vitória com mais votos (de 10% em 10%).</p>
          </div>
        ) : null}
        <FerramentasFiltro
          modoSoma={modoSoma} aoAlternarSoma={alternarSoma} unidades={ROT[nivel][2]} preferencias={pref}
          busca={{ rotulo: 'Consultar', placeholder: 'Freguesia, concelho, círculo…', itens, vazio: 'Nada com esse nome', aoEscolher: consultar }}
        />
      </aside>

      <main className="mapa" aria-label={`Mapa — ${nomeTipoPT(eleicao)}, ${eleicao.data} — ${titulo}`}>
        {malha ? (
          <Mapa
            chave={`pt:${eleicao.caop}:${circ ?? 'pt'}:${nivel}:${so ? [...so].join(',') : ''}`}
            malha={malha}
            cores={coresMapa}
            selecionado={selecao.length === 1 ? selecao[0] : null}
            selecionados={selecao.length > 1 ? selecao : undefined}
            destaque={null}
            mundo={false}
            aoSelecionar={aoSelecionar}
            aoAbrir={aoAbrir}
            descrever={descrever}
            nomeArquivo={`sigoli-portugal-${eleicao.slug}${circ ? `-${circ}` : ''}-${nivel}`}
            aoSlide={total && a ? (m) => setSlide({ mapa: m, dados: dadosSlide() }) : undefined}
            tracoArea={nivel === 'freguesias' ? TRACO_FINO : undefined}
          />
        ) : null}
        {carregando && !erro ? <Carregando texto={`Carregando as ${eleicao.tipo === 'pr' ? 'presidenciais' : 'legislativas'} de ${eleicao.ano}…`} /> : null}
        <p className="creditos-mapa">Malha: CAOP {eleicao.caop.replace('_', '.')} (Direção-Geral do Território); Madeira e Açores fora de posição · Resultados: SGMAI</p>
      </main>

      {slide ? <GeradorSlide dados={slide.dados} mapa={slide.mapa} aoFechar={() => setSlide(null)} /> : null}
      <PainelPT
        troca={troca}
        titulo={titulo} trilha={trilha} contexto={contexto} eleicao={eleicao} total={total} partidos={a?.partidos ?? []} cores={cores}
        vitorias={selecao.length ? null : vitorias} unidade={unidade} foco={foco} focoSoVitorias={focoSoVitorias}
        aoFocar={(i) => atualizar({ foco: i === null || i === foco ? null : String(i) })}
        aoMudarFocoSoVitorias={(v) => atualizar({ fv: v ? '1' : null })}
        lugares={lugares} nacional={nacional} emig={nacional && emig ? emig : null} antiga={eleicao.ano < 2013} erro={!!erro}
        aoAbrirCirculo={selecao.length === 1 && nivel === 'circulos' ? () => aoAbrir(selecao[0]) : undefined}
        acoes={acoes} resumo={resumo}
        abas={[
          { rotulo: 'Presidente', href: hrefDe(eleicao.tipo === 'pr' ? eleicao : outroTipo), atual: eleicao.tipo === 'pr' },
          { rotulo: 'Assembleia da República', href: hrefDe(eleicao.tipo === 'ar' ? eleicao : outroTipo), atual: eleicao.tipo === 'ar' },
        ]}
        turnos={irmas.length > 1 ? irmas.map((e) => ({ rotulo: e.aba ?? '', href: hrefDe(e), atual: e.slug === eleicao.slug })) : []}
      />
    </div>
  );
}

function PainelPT(p: {
  troca: { botao: (i: number, nome: string, partido: string) => React.ReactNode; seletor: React.ReactNode };
  titulo: string; trilha: { rotulo: string; href?: string; acao?: () => void }[]; contexto: string | null; eleicao: EleicaoPT;
  total: TotalPT | null; partidos: PartidoPT[]; cores: Faixas[];
  vitorias: number[] | null; unidade: [string, string]; foco: number | null; focoSoVitorias: boolean;
  aoFocar: (i: number | null) => void; aoMudarFocoSoVitorias: (v: boolean) => void;
  lugares: number[] | null; nacional: boolean; emig: TotalPT | null; antiga: boolean; erro: boolean; aoAbrirCirculo?: () => void; acoes: AcaoSelecao[]; resumo: string | null;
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
  const ar = p.eleicao.tipo === 'ar';
  const linhas = t ? p.partidos.map((c, i) => ({ i, c, v: t.v[i] ?? 0, m: p.lugares?.[i] ?? 0, cor: p.cores[i]?.['50'] ?? NEUTRO['50'] }))
    .filter((l) => l.v > 0).sort((x, y) => y.v - x.v) : [];
  const totalLug = p.lugares ? p.lugares.reduce((x, y) => x + y, 0) : 0;
  const ordemLug = p.lugares ? p.partidos.map((_, i) => i).filter((i) => p.lugares![i] > 0).sort((x, y) => p.lugares![y] - p.lugares![x]) : [];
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
        <AcoesSelecao acoes={p.acoes} />
        {p.aoAbrirCirculo ? (
          <button type="button" className="abrir-cidade" onClick={p.aoAbrirCirculo}>Abrir o círculo<span>concelhos e freguesias</span></button>
        ) : null}
        <p className="subtitulo">{nomeTipoPT(p.eleicao)}{p.eleicao.aba ? `, ${p.eleicao.aba}` : ''}, {p.eleicao.data}. Percentuais sobre os votantes, como nos resultados oficiais.</p>
        {p.turnos.length ? (
          <div className="segmentado" role="group" aria-label="Volta">
            {p.turnos.map((x) => <Link key={x.href} href={x.href} scroll={false} prefetch={false} aria-current={x.atual ? 'page' : undefined}>{x.rotulo}</Link>)}
          </div>
        ) : null}
      </header>

      {p.erro ? <div className="aviso" role="alert"><p>Não foi possível carregar os resultados.</p><p>Verifique sua conexão e recarregue a página.</p></div> : null}

      {p.lugares && totalLug ? (
        <div className="cadeiras-es" style={{ margin: '0 20px 14px' }}>
          <p className="campo-rotulo" style={{ margin: '0 0 6px' }}>
            Deputados eleitos: {totalLug}{p.nacional ? ` (maioria: ${Math.floor(totalLug / 2) + 1})` : ''}
          </p>
          <div style={{ display: 'flex', height: 14, borderRadius: 4, overflow: 'hidden', position: 'relative', background: 'var(--borda, #ddd)' }}>
            {ordemLug.map((i) => <i key={i} title={`${p.partidos[i].s}: ${p.lugares![i]}`} style={{ width: `${(100 * p.lugares![i]) / totalLug}%`, background: p.cores[i]['50'] }} />)}
            {p.nacional ? <b aria-hidden style={{ position: 'absolute', left: '50%', top: -2, bottom: -2, width: 2, background: 'var(--text)' }} /> : null}
          </div>
          <p className="num" style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 12px', margin: '6px 0 0', fontWeight: 600 }}>
            {ordemLug.map((i) => <span key={i}><i aria-hidden style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, marginRight: 4, background: p.cores[i]['50'] }} />{p.partidos[i].s} {p.lugares![i]}</span>)}
          </p>
        </div>
      ) : null}

      {t ? (
        <dl className="indicadores">
          {t.ins ? <>
            <div><dt>Comparecimento</dt><dd className="num">{pct(t.vot / t.ins, 1)}</dd></div>
            <div><dt>Abstenção</dt><dd className="num">{pct(1 - t.vot / t.ins, 1)}</dd></div>
          </> : <div><dt>Votantes</dt><dd className="num">{votos(t.vot)}</dd></div>}
          {p.eleicao.ano === 1975 ? (
            <div><dt>Brancos e nulos</dt><dd className="num">{t.vot ? pct((t.bra + t.nul) / t.vot, 1) : '–'}</dd></div>
          ) : (
            <>
              <div><dt>Brancos</dt><dd className="num">{t.vot ? pct(t.bra / t.vot, 1) : '–'}</dd></div>
              <div><dt>Nulos</dt><dd className="num">{t.vot ? pct(t.nul / t.vot, 1) : '–'}</dd></div>
            </>
          )}
        </dl>
      ) : null}

      <p className="dica">
        {p.foco !== null
          ? p.focoSoVitorias ? `Mapa mostrando só onde ${ar ? 'este partido' : 'este candidato'} venceu, no degradê do %; o resto fica cinza. Clique de novo no nome para voltar.`
            : `Mapa mostrando o % ${ar ? 'deste partido' : 'deste candidato'} em cada ${p.unidade[0]}. Clique de novo para voltar.`
          : `Clique num${ar ? ' partido' : ' candidato'} para ver onde ele teve mais votos.`}
      </p>
      {p.foco !== null ? (
        <div className="segmentado modo-foco" role="group" aria-label="Como mostrar no mapa" style={{ margin: '0 20px 10px' }}>
          <button type="button" aria-pressed={!p.focoSoVitorias} onClick={() => p.aoMudarFocoSoVitorias(false)}>Degradê do %</button>
          <button type="button" aria-pressed={p.focoSoVitorias} onClick={() => p.aoMudarFocoSoVitorias(true)}>Só onde venceu</button>
        </div>
      ) : null}

      <ul className="lista">
        {linhas.map((l) => {
          const pc = t && t.vot ? l.v / t.vot : 0;
          const venc = p.vitorias ? p.vitorias[l.i] : 0;
          const ini = ar ? l.c.s.replace(/[^A-Za-zÀ-ú]/g, '').slice(0, 3).toUpperCase() : l.c.n.split(' ').filter((x) => x.length > 2).map((x) => x[0]).join('').slice(0, 2).toUpperCase();
          return (
            <li key={l.i}>
              <button className="linha" aria-pressed={p.foco === l.i} onClick={() => p.aoFocar(l.i)}>
                <span className="avatar num" data-digitos={ini.length} style={{ '--cor': l.cor, color: textoSobre(l.cor) } as React.CSSProperties}>{ini}</span>
                <span className="linha-info">
                  <span className="linha-nome">{ar ? l.c.s : l.c.n}</span>
                  <span className="linha-meta">{ar ? (l.c.inclui && l.c.inclui.length > 1 ? `${l.c.n} (${l.c.inclui.join(', ')})` : l.c.n) : ''}{l.m ? `${ar && l.c.n ? ' · ' : ''}${l.m} ${l.m === 1 ? 'deputado' : 'deputados'}` : ''}</span>
                  {venc ? <span className="linha-meta linha-vitorias">Vencedor em {votos(venc)} {venc === 1 ? p.unidade[0] : p.unidade[1]}</span> : null}
                </span>
                <span className="linha-num"><span className="num linha-pct">{pct(pc, 2)}</span><span className="num linha-votos">{votos(l.v)} votos</span></span>
                <span className="barra" aria-hidden><i style={{ background: l.cor, transform: `scaleX(${Math.min(1, pc)})` }} /></span>
              </button>
              {p.troca.botao(l.i, (ar ? l.c.s : l.c.n), l.c.n)}
            </li>
          );
        })}
      </ul>
      {p.troca.seletor}

      <footer className="rodape">
        <p>
          Fonte: <a href="https://www.sg.mai.gov.pt/pt/AdministracaoEleitoral/Resultadoseleitorais/Pages/default.aspx" target="_blank" rel="noreferrer">SGMAI
          — Administração Eleitoral</a> (resultados do apuramento por freguesia). Malha: <a href="https://www.dgterritorio.gov.pt/cartografia/cartografia-tematica/caop" target="_blank" rel="noreferrer">CAOP</a>,
          Direção-Geral do Território.
          {p.emig ? ` O total de Portugal inclui os círculos da emigração (Europa e Fora da Europa): ${votos(p.emig.vot)} votantes${ar && p.emig.m ? ` e ${p.emig.m.reduce((x, y) => x + y, 0)} deputados` : ''}, sem lugar no mapa.` : ''}
          {p.eleicao.ano === 1975 ? ' Em 1975 o apuramento juntou os votos brancos e nulos.' : ''}
          {p.antiga ? ' As freguesias da época foram somadas às da divisão atual pela tabela de correspondência do INE (reorganização de 2013); as poucas sem par seguro (menos de 1% dos votos na maioria dos anos) contam só no concelho.' : ''}
          {ar ? ' Listas da mesma coligação nos vários círculos aparecem somadas (por exemplo, PPD/PSD.CDS-PP e PPD/PSD.CDS-PP.PPM como AD).' : ''}
        </p>
      </footer>
    </aside>
  );
}
