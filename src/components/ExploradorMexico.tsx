'use client';
/**
 * México, eleição presidencial (ADR 0035): o mesmo mapa do Brasil (Mapa.tsx, cores e gaveta) por estado, município ou
 * seção eleitoral. Rota /mexico/{ano}; na URL: ?estado=jalisco (abre o estado), ?nivel=municipios|secoes,
 * ?sel=ids (seleção, vírgula soma), ?foco=i e ?fv=1 (só onde venceu).
 */
import GeradorSlide, { pastaLogo, type DadosSlide } from './GeradorSlide';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useId, useMemo, useRef, useState } from 'react';
import { useCoresEscolhidas, useTrocaDeCor } from './SeletorCor';
import Mapa from './Mapa';
import SeletorPais from './SeletorPais';
import { AcoesSelecao, FerramentasFiltro, SeletorEstados, filtrarMalha, itensBusca, resumoSoma, useModoSoma, usePreferencias, useSo, type AcaoSelecao } from './Consulta';
import Carregando from './Carregando';
import { Alcas, useLarguras } from './Colunas';
import { NEUTRO, textoSobre, type Faixas, TRACO_FINO } from '@/lib/cores';
import { useArquivo } from '@/lib/dados';
import { caixaGeo } from '@/lib/projecao';
import { pct, votos } from '@/lib/formato';
import {
  ANOS_MX, DATAS_MX, ESTADOS_MX, buscarArquivoMX, buscarMalhaEstadoMX, buscarMalhaPaisMX, buscarSecoesMX, corDaAreaMX, coresMX,
  estadoMXPorSlug, nomeEstadoMX, somarMX, vencedorMX, type CandidatoMX, type LinhaMX,
} from '@/lib/mexico';

type Nivel = 'estados' | 'municipios' | 'secoes';
const VAZIO = { type: 'FeatureCollection' as const, features: [] };

export default function ExploradorMexico({ ano }: { ano: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  // antes de 1994 só há o resultado por estado (Wikipedia)
  const soEstados = ano < 1994;
  const ee = soEstados ? null : estadoMXPorSlug(params.get('estado') ?? '');
  const nivelParam = params.get('nivel');
  // vários estados juntos por seção (?so=14,15&nivel=secoes, sem ?estado)
  const soBruto = params.get('so');
  const estadosJuntos = !ee && !soEstados && nivelParam === 'secoes' && soBruto && soBruto.split(',').every((x) => x.length === 2)
    ? soBruto.split(',').filter((x) => ESTADOS_MX[x]).sort() : null;
  const nivel: Nivel = ee
    ? (nivelParam === 'secoes' ? 'secoes' : 'municipios')
    : estadosJuntos?.length ? 'secoes' : (nivelParam === 'municipios' && !soEstados ? 'municipios' : 'estados');
  const selecao = useMemo(() => (params.get('sel') ?? '').split(',').filter(Boolean), [params]);
  const focoParam = params.get('foco');
  const foco = focoParam !== null && /^\d$/.test(focoParam) ? Number(focoParam) : null;
  const focoSoVitorias = params.get('fv') === '1';

  const atualizar = useCallback((mud: Record<string, string | null>) => {
    const q = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(mud)) { if (v === null || v === '') q.delete(k); else q.set(k, v); }
    const s = q.toString();
    router.replace(`${pathname}${s ? `?${s}` : ''}`, { scroll: false });
  }, [params, pathname, router]);
  const hrefDe = useCallback((x: number, e: string | null = ee, nv: Nivel | null = null) => {
    const q = new URLSearchParams();
    if (e) q.set('estado', ESTADOS_MX[e][1]);
    const n = nv ?? (e === ee ? nivel : null);
    if (n && n !== (e ? 'municipios' : 'estados')) q.set('nivel', n);
    const s = q.toString();
    return `/mexico/${x}${s ? `?${s}` : ''}`;
  }, [ee, nivel]);

  const pref = usePreferencias();
  const daltonico = pref.daltonico;
  const [modoSoma, alternarSoma] = useModoSoma();
  // ?so=ids: só as áreas de dentro das escolhidas, num nível mais fino
  const so = useSo(params);

  const arq = useArquivo(() => buscarArquivoMX(ano), `mx:${ano}`);
  const pais = useArquivo(ee ? null : buscarMalhaPaisMX, 'mx-malha');
  const estado = useArquivo(ee ? () => buscarMalhaEstadoMX(ee) : null, `mx-malha:${ee}`);
  const secoes = useArquivo(ee && nivel === 'secoes' ? () => buscarSecoesMX(ee) : null, `mx-secoes:${ee}`);
  const juntos = useArquivo(estadosJuntos?.length
    ? () => Promise.all(estadosJuntos.map((e) => Promise.all([buscarMalhaEstadoMX(e), buscarSecoesMX(e)]).then(([m, d]) => ({ e, m, d }))))
    : null, `mx-juntos:${estadosJuntos?.join(',') ?? ''}`);
  const { larguras, mudar: mudarLargura } = useLarguras();
  const a = arq.dados;
  const n = a?.cands.length ?? 0;
  const coresEsc = useCoresEscolhidas();
  const cores = useMemo(() => (a ? coresMX(a, daltonico) : []), [a, daltonico, coresEsc.versao]); // eslint-disable-line react-hooks/exhaustive-deps
  const troca = useTrocaDeCor(cores, daltonico, coresEsc, { nome: 'México', rotulos: a?.cands.map((c) => (c.s ? `${c.n} (${c.s})` : c.n)) ?? [] });

  const secIdx = useMemo(() => {
    if (juntos.dados) {
      // ids de seção se repetem entre estados: no mapa de vários estados, "{estado}-{seção}"
      const r = new Map<string, LinhaMX>();
      for (const { e, d } of juntos.dados) {
        const lista = d.v[String(ano)];
        if (lista) d.ids.forEach((id, i) => r.set(`${e}-${id}`, lista[i]));
      }
      return r;
    }
    const d = secoes.dados;
    if (!d) return null;
    const lista = d.v[String(ano)];
    if (!lista) return new Map<string, LinhaMX>();
    return new Map(d.ids.map((id, i) => [String(id), lista[i]]));
  }, [secoes.dados, juntos.dados, ano]);

  const malhaBase = useMemo(() => {
    if (estadosJuntos?.length) {
      const j = juntos.dados;
      if (!j) return null;
      const sec = { type: 'FeatureCollection' as const, features: j.flatMap(({ e, m }) => m.secoes.features.map((f) => ({ ...f, id: `${e}-${f.id}` }))) };
      const mun = { type: 'FeatureCollection' as const, features: j.flatMap(({ m }) => m.municipios.features) };
      return { municipios: sec, linhas: mun, bbox: caixaGeo(sec) };
    }
    if (!ee) {
      const m = pais.dados;
      if (!m) return null;
      if (nivel === 'estados') return { municipios: m.estados, linhas: VAZIO, bbox: m.bbox };
      return { municipios: m.municipios, linhas: m.estados, bbox: m.bbox };
    }
    const m = estado.dados;
    if (!m) return null;
    if (nivel === 'secoes') return { municipios: m.secoes, linhas: m.municipios, bbox: m.bbox };
    return { municipios: m.municipios, linhas: VAZIO, bbox: m.bbox };
  }, [ee, nivel, pais.dados, estado.dados, juntos.dados, estadosJuntos?.join(',')]);
  const malha = useMemo(() => (so && !estadosJuntos ? filtrarMalha(malhaBase, so, (f: GeoJSON.Feature) => { const id = String(f.id); const m = (f.properties as { m?: string } | null)?.m; return [...so!].some((s) => (s.length === 2 ? id.startsWith(s) : m === s || id === s)); }, (f: GeoJSON.Feature) => so!.has(String(f.id))) : malhaBase), [malhaBase, so]);

  const totalDe = useCallback((id: string): LinhaMX | null => {
    if (!a) return null;
    if (nivel === 'estados') return a.estados[id] ?? null;
    if (nivel === 'municipios') return a.mun[id] ?? null;
    return secIdx?.get(id) ?? null;
  }, [a, nivel, secIdx]);
  const nomeArea = useCallback((id: string) => {
    if (nivel === 'estados') return nomeEstadoMX(id);
    if (nivel === 'municipios') return a?.nomes[id] ?? id;
    if (id.includes('-')) return `Seção ${id.slice(3)} (${nomeEstadoMX(id.slice(0, 2))})`;
    return `Seção ${id}`;
  }, [nivel, a]);

  const coresMapa = useMemo(() => {
    if (!malha || !a || !cores.length) return null;
    const m = new Map<string, string>();
    for (const f of malha.municipios.features) {
      const c = corDaAreaMX(totalDe(String(f.id)), cores, foco, focoSoVitorias);
      if (c) m.set(String(f.id), c);
    }
    return m;
  }, [malha, a, totalDe, cores, foco, focoSoVitorias]);
  const vitorias = useMemo(() => {
    const r = new Array<number>(n).fill(0);
    if (!malha) return r;
    for (const f of malha.municipios.features) {
      const t = totalDe(String(f.id));
      if (!t) continue;
      const iv = vencedorMX(t);
      if (iv >= 0) r[iv]++;
    }
    return r;
  }, [malha, totalDe, n]);

  const total = useMemo<LinhaMX | null>(() => {
    if (!a) return null;
    if (selecao.length) return somarMX(selecao.map(totalDe).filter((t): t is LinhaMX => !!t), n);
    if (estadosJuntos?.length) return somarMX(estadosJuntos.map((e) => a.estados[e]).filter((t): t is LinhaMX => !!t), n);
    if (so && malha) return somarMX(malha.municipios.features.map((f) => totalDe(String(f.id))).filter((t): t is LinhaMX => !!t), n);
    if (!ee) return a.nac;
    return a.estados[ee] ?? null;
  }, [a, selecao, totalDe, ee, n, so, malha]);

  const unidade: [string, string] = nivel === 'estados' ? ['estado', 'estados'] : nivel === 'municipios' ? ['município', 'municípios'] : ['seção', 'seções'];
  const titulo0 = selecao.length === 1 ? nomeArea(selecao[0])
    : selecao.length > 1 ? `${selecao.length} ${unidade[1]} ${nivel === 'secoes' ? 'somadas' : 'somados'}`
      : ee ? nomeEstadoMX(ee) : 'México';
  const contexto = selecao.length === 1 && nivel === 'municipios' && !ee ? nomeEstadoMX(selecao[0].slice(0, 2))
    : selecao.length === 1 && nivel === 'secoes' && ee ? nomeEstadoMX(ee) : null;
  const trilha: { rotulo: string; href?: string; acao?: () => void }[] = [];
  if (ee) trilha.push({ rotulo: 'México', href: hrefDe(ano, null, 'estados') });
  if (selecao.length) trilha.push({ rotulo: ee ? nomeEstadoMX(ee) : 'México', acao: () => atualizar({ sel: null }) });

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
    if (nivel === 'secoes') return;
    const e = id.slice(0, 2);
    if (e === ee) {
      if (nivel === 'municipios') router.push(hrefDe(ano, ee, 'secoes'), { scroll: false });
      return;
    }
    if (!ESTADOS_MX[e]) return;
    const q = new URLSearchParams({ estado: ESTADOS_MX[e][1] });
    if (nivel === 'municipios') q.set('sel', id);
    if (foco !== null) q.set('foco', String(foco));
    router.push(`/mexico/${ano}?${q.toString()}`, { scroll: false });
  }, [nivel, ee, router, hrefDe, ano, foco]);
  const descrever = useCallback((id: string) => {
    const t = totalDe(id);
    const nome = nomeArea(id);
    const tit = nivel === 'municipios' && !ee ? `${nome} (${nomeEstadoMX(id.slice(0, 2))})` : nome;
    if (!t || !t[1] || !a) return { titulo: tit, linha: 'Sem dado desta eleição' };
    const i = foco ?? vencedorMX(t);
    return { titulo: tit, linha: `${a.cands[i]?.n ?? '–'}: ${pct((t[4 + i] ?? 0) / t[1], 1)}` };
  }, [totalDe, nomeArea, nivel, ee, a, foco]);

  const carregando = arq.carregando || (ee ? estado.carregando : pais.carregando) || secoes.carregando || juntos.carregando || !malha;
  const erro = arq.erro || pais.erro || estado.erro || secoes.erro || juntos.erro;
  const idEstado = useId();

  // consulta (como no Brasil): soma, áreas escolhidas vistas num nível mais fino, busca
  const ordemNiveis = ee ? ['municipios', 'secoes'] : ['estados', 'municipios'];
  const ROT: Record<string, [string, string, string, boolean]> = { estados: ['Estados', 'estado', 'estados', false], municipios: ['Municípios', 'município', 'municípios', false], secoes: ['Seções', 'seção', 'seções', true] };
  const nomeDeSo = (id: string) => (id.length === 2 ? nomeEstadoMX(id) : a?.nomes[id] ?? id);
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
  // consulta em todo o país: as áreas do mapa e qualquer estado ou município (abre o estado com ele marcado)
  const naTela = useMemo(() => new Set(malha?.municipios.features.map((f) => String(f.id)) ?? []), [malha]);
  const itens = useMemo(() => {
    if (!malha) return null;
    const lista: [string, string, string][] = malha.municipios.features.map((f) => {
      const id = String(f.id);
      return [id, nomeArea(id), nivel === 'estados' ? 'México' : nomeEstadoMX(ee ?? id.slice(0, 2))];
    });
    for (const e of Object.keys(ESTADOS_MX)) if (!naTela.has(e)) lista.push([e, nomeEstadoMX(e), 'Estado']);
    for (const [id, nome] of Object.entries(a?.nomes ?? {})) if (!naTela.has(id) && ESTADOS_MX[id.slice(0, 2)]) lista.push([id, nome, `Município · ${nomeEstadoMX(id.slice(0, 2))}`]);
    return itensBusca(lista);
  }, [malha, naTela, nomeArea, nivel, ee, a]);
  const consultar = useCallback((id: string) => {
    if (naTela.has(id)) return aoSelecionar(id);
    const e = id.slice(0, 2);
    if (!ESTADOS_MX[e]) return;
    const q = new URLSearchParams({ estado: ESTADOS_MX[e][1] });
    if (id.length > 2) q.set('sel', id);
    if (foco !== null) q.set('foco', String(foco));
    router.push(`/mexico/${ano}?${q.toString()}`, { scroll: false });
  }, [naTela, aoSelecionar, router, ano, foco]);

  // slide 1920 × 1080 (ADR 0067)
  const [slide, setSlide] = useState<{ dados: DadosSlide; mapa: { svg: string; w: number; h: number } | null } | null>(null);
  const dadosSlide = (): DadosSlide => {
    const t = total!, base = t[1] || 1;
    return { ano: String(ano), turno: '', pais: 'mx', local: titulo, tipo: 'Eleição presidencial', arquivo: `sigoli-mexico-${ano}`,
      cands: a!.cands.map((c, i) => ({ c, i, v: t[4 + i] ?? 0 })).filter((x) => x.v > 0).sort((x, y) => y.v - x.v)
        .map((x) => ({ nome: x.c.n, partido: x.c.s, logo: pastaLogo(x.c.s || x.c.k), pct: x.v / base, votos: x.v, cor: cores[x.i]?.['50'] ?? NEUTRO['50'] })) };
  };
  return (
    <div className="app" style={{ '--col-esq': `${larguras.esq}px`, '--col-dir': `${larguras.dir}px` } as React.CSSProperties}>
      <Alcas larguras={larguras} mudar={mudarLargura} />
      <aside className="filtros" aria-label="Filtros">
        <div className="bloco-marca">
          <Link href="/#mexico" className="marca" aria-label="Sigoli.TSE, página inicial"><b>Sigoli</b><span>.TSE</span></Link>
          <p className="marca-sub">México · Presidente, até a seção eleitoral</p>
        </div>
        <SeletorPais atual="mexico" />
        <div className="campo campo-ano">
          <span className="campo-rotulo">Eleição</span>
          <select className="select" aria-label="Ano" value={ano} onChange={(e) => router.push(hrefDe(Number(e.target.value)), { scroll: false })}>
            <optgroup label="Até a seção eleitoral">
              {ANOS_MX.filter((x) => x >= 1994).map((x) => <option key={x} value={x}>{x}</option>)}
            </optgroup>
            <optgroup label="Por estado (Wikipedia)">
              {ANOS_MX.filter((x) => x < 1994).map((x) => <option key={x} value={x}>{x}</option>)}
            </optgroup>
          </select>
        </div>
        <div className="campo campo-onde">
          <label htmlFor={idEstado}>Onde</label>
          <select id={idEstado} className="select" value={ee ?? 'mx'} disabled={soEstados}
            onChange={(e) => router.push(hrefDe(ano, e.target.value === 'mx' ? null : e.target.value, e.target.value === 'mx' ? 'estados' : 'municipios'), { scroll: false })}>
            <option value="mx">México</option>
            {Object.entries(ESTADOS_MX).sort((x, y) => x[1][0].localeCompare(y[1][0], 'pt')).map(([k, e]) => <option key={k} value={k}>{e[0]}</option>)}
          </select>
          {!ee && !soEstados ? (
            <SeletorEstados rotulo="Vários estados juntos" nivelFino="seção"
              itens={Object.entries(ESTADOS_MX).map(([k, e]) => [k, e[0]] as [string, string])}
              valor={estadosJuntos?.length ? new Set(estadosJuntos) : null}
              aoAplicar={(ids) => atualizar({ so: ids ? ids.join(',') : null, sel: null, nivel: ids ? 'secoes' : null })} />
          ) : null}
        </div>
        <div className="campo campo-nivel">
          <span className="campo-rotulo">Ver por</span>
          <div className="segmentado nivel" role="group" aria-label="Ver por">
            {ee ? (
              <>
                <button aria-pressed={nivel === 'municipios'} onClick={() => atualizar({ nivel: null, sel: null })}>Municípios</button>
                <button aria-pressed={nivel === 'secoes'} onClick={() => atualizar({ nivel: 'secoes', sel: null })}>Seções</button>
              </>
            ) : (
              <>
                <button aria-pressed={nivel === 'estados'} onClick={() => atualizar({ nivel: null, sel: null, so: estadosJuntos ? null : params.get('so') })}>Estados</button>
                <button aria-pressed={nivel === 'municipios'} disabled={soEstados} title={soEstados ? 'Só de 1994 em diante' : undefined} onClick={() => atualizar({ nivel: 'municipios', sel: null, so: estadosJuntos ? null : params.get('so') })}>Municípios</button>
                {estadosJuntos?.length ? <button aria-pressed={true}>Seções</button> : null}
              </>
            )}
          </div>
          <p className="marca-sub dica-nivel" style={{ marginTop: 6 }}>
            {ee
              ? 'Clique numa área para ver o resultado; shift + clique soma várias. Dois cliques num município abrem as seções eleitorais.'
              : 'Clique numa área para ver o resultado; shift + clique soma várias. Dois cliques abrem o estado.'}
          </p>
        </div>
        {a && foco === null ? (
          <div className="campo legenda-bloco">
            <span className="campo-rotulo">Vencedor {nivel === 'estados' ? 'no estado' : nivel === 'municipios' ? 'no município' : 'na seção'}</span>
            <div className="legenda">
              {a.cands.map((c, i) => (vitorias[i] ? <div key={c.k} className="legenda-item"><i style={{ background: cores[i]['50'] }} /><span>{c.n}</span></div> : null))}
            </div>
            <p className="marca-sub" style={{ marginTop: 8 }}>Tom mais escuro: vitória com mais votos (de 10% em 10%).</p>
          </div>
        ) : null}
        <FerramentasFiltro
          modoSoma={modoSoma} aoAlternarSoma={alternarSoma} unidades={ROT[nivel][2]} preferencias={pref}
          busca={{ rotulo: 'Consultar', placeholder: nivel === 'secoes' ? 'Seção, município, estado…' : 'Município, estado…', itens, vazio: 'Nada com esse nome', aoEscolher: consultar }}
        />
      </aside>

      <main className="mapa" aria-label={`Mapa da eleição presidencial de ${ano} — ${titulo}`}>
        {malha ? (
          <Mapa
            chave={`mx:${ee ?? 'mx'}:${nivel}:${so ? [...so].join(',') : ''}`}
            malha={malha}
            cores={coresMapa}
            selecionado={selecao.length === 1 ? selecao[0] : null}
            selecionados={selecao.length > 1 ? selecao : undefined}
            destaque={null}
            mundo={false}
            aoSelecionar={aoSelecionar}
            aoAbrir={aoAbrir}
            descrever={descrever}
            nomeArquivo={`sigoli-mexico-${ano}${ee ? `-${ESTADOS_MX[ee][1]}` : ''}-${nivel}`}
            aoSlide={total && a ? (m) => setSlide({ mapa: m, dados: dadosSlide() }) : undefined}
            tracoArea={nivel === 'secoes' ? TRACO_FINO : undefined}
          />
        ) : null}
        {carregando && !erro ? <Carregando texto={`Carregando a eleição de ${ano}…`} /> : null}
        <p className="creditos-mapa">Malha: cartografia eleitoral do IFE (2006), via emagar/mxDistritos · Resultados: INE (cómputos distritais)</p>
      </main>

      {slide ? <GeradorSlide dados={slide.dados} mapa={slide.mapa} aoFechar={() => setSlide(null)} /> : null}
      <PainelMX
        troca={troca}
        titulo={titulo} trilha={trilha} contexto={contexto} ano={ano} total={total} cands={a?.cands ?? []} cores={cores}
        vitorias={selecao.length ? null : vitorias} unidade={unidade} foco={foco} focoSoVitorias={focoSoVitorias}
        aoFocar={(i) => atualizar({ foco: i === null || i === foco ? null : String(i) })}
        aoMudarFocoSoVitorias={(v) => atualizar({ fv: v ? '1' : null })}
        secoes={nivel === 'secoes'} erro={!!erro}
        aoAbrirEstado={selecao.length === 1 && nivel === 'estados' ? () => aoAbrir(selecao[0]) : undefined}
        acoes={acoes} resumo={resumo}
      />
    </div>
  );
}

function PainelMX(p: {
  troca: { botao: (i: number, nome: string, partido: string) => React.ReactNode; seletor: React.ReactNode };
  titulo: string; trilha: { rotulo: string; href?: string; acao?: () => void }[]; contexto: string | null; ano: number;
  total: LinhaMX | null; cands: CandidatoMX[]; cores: Faixas[];
  vitorias: number[] | null; unidade: [string, string]; foco: number | null; focoSoVitorias: boolean;
  aoFocar: (i: number | null) => void; aoMudarFocoSoVitorias: (v: boolean) => void;
  secoes: boolean; erro: boolean; aoAbrirEstado?: () => void; acoes: AcaoSelecao[]; resumo: string | null;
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
  const linhas = t ? [
    ...p.cands.map((c, i) => ({ i, nome: c.n, meta: c.s, v: t[4 + i] ?? 0, cor: p.cores[i]?.['50'] ?? NEUTRO['50'] })).sort((x, y) => y.v - x.v),
    ...(t[3] > 0 ? [{ i: -1, nome: 'Candidatos não registrados', meta: 'Votos escritos na cédula', v: t[3], cor: NEUTRO['50'] }] : []),
  ] : [];
  return (
    <aside ref={ref} className="painel" aria-label="Resultados" data-aberta={aberta} data-arrastando={arrastando}>
      <button className="puxador" aria-label={aberta ? 'Recolher resultados' : 'Expandir resultados'} aria-expanded={aberta}
        onPointerDown={aoApertar} onPointerMove={aoMover} onPointerUp={aoSoltar}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setAberta((a) => !a)} />
      <nav className="abas" aria-label="Cargo"><a aria-current="page">Presidente</a></nav>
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
        {p.aoAbrirEstado ? (
          <button type="button" className="abrir-cidade" onClick={p.aoAbrirEstado}>Abrir o estado<span>municípios e seções eleitorais</span></button>
        ) : null}
        <p className="subtitulo">Presidente, {DATAS_MX[p.ano]}. Percentuais sobre a votação total (com nulos), como nos cómputos do INE.</p>
      </header>

      {p.erro ? <div className="aviso" role="alert"><p>Não foi possível carregar os resultados.</p><p>Verifique sua conexão e recarregue a página.</p></div> : null}

      {t ? (
        <dl className="indicadores">
          {t[0] ? <>
            <div><dt>Comparecimento</dt><dd className="num">{pct(t[1] / t[0], 1)}</dd></div>
            <div><dt>Abstenção</dt><dd className="num">{pct(1 - t[1] / t[0], 1)}</dd></div>
          </> : <div><dt>Votantes</dt><dd className="num">{votos(t[1])}</dd></div>}
          <div><dt>Nulos</dt><dd className="num">{t[1] ? pct(t[2] / t[1], 1) : '–'}</dd></div>
        </dl>
      ) : null}

      <p className="dica">
        {p.foco !== null
          ? p.focoSoVitorias ? 'Mapa mostrando só onde este candidato venceu, no degradê do % dele; o resto fica cinza. Clique de novo no nome para voltar.'
            : `Mapa mostrando o % deste candidato em cada ${p.unidade[0]}. Clique de novo para voltar.`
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
          const pc = t && t[1] ? l.v / t[1] : 0;
          const venc = l.i >= 0 && p.vitorias ? p.vitorias[l.i] : 0;
          const ini = l.i >= 0 ? l.nome.split(' ').filter((x) => x.length > 2).map((x) => x[0]).join('').slice(0, 2).toUpperCase() : '…';
          return (
            <li key={l.i}>
              <button className="linha" aria-pressed={p.foco === l.i} disabled={l.i < 0} onClick={() => l.i >= 0 && p.aoFocar(l.i)}>
                <span className="avatar num" data-digitos={ini.length} style={{ '--cor': l.cor, color: textoSobre(l.cor) } as React.CSSProperties}>{ini}</span>
                <span className="linha-info">
                  <span className="linha-nome">{l.nome}</span>
                  <span className="linha-meta">{l.meta}</span>
                  {venc ? <span className="linha-meta linha-vitorias">Vencedor em {votos(venc)} {venc === 1 ? p.unidade[0] : p.unidade[1]}</span> : null}
                </span>
                <span className="linha-num"><span className="num linha-pct">{pct(pc, 2)}</span><span className="num linha-votos">{votos(l.v)} votos</span></span>
                <span className="barra" aria-hidden><i style={{ background: l.cor, transform: `scaleX(${Math.min(1, pc)})` }} /></span>
              </button>
              {p.troca.botao(l.i, l.nome, l.meta)}
            </li>
          );
        })}
      </ul>
      {p.troca.seletor}

      <footer className="rodape">
        <p>
          Fonte: cómputos distritais do <a href="https://portal.ine.mx/" target="_blank" rel="noreferrer">INE</a> (IFE até 2012) por casilla,
          reunidos por Eric Magar em <a href="https://github.com/emagar/elecRetrns" target="_blank" rel="noreferrer">emagar/elecRetrns</a>; malha
          da cartografia eleitoral de 2006 em <a href="https://github.com/emagar/mxDistritos" target="_blank" rel="noreferrer">emagar/mxDistritos</a>.
          Nos votos das coligações, o candidato soma todos os partidos e combinações que o apoiaram.
          {p.ano <= 2000 ? ' Em 1994 e 2000 os arquivos não trazem a lista nominal, por isso não há participação.' : ''}
          {p.secoes && p.ano >= 2018 ? ' Seções criadas depois de 2006 não aparecem no mapa de seções (contam no município e no estado).' : ''}
        </p>
      </footer>
    </aside>
  );
}
