'use client';
/**
 * Estados Unidos, eleição presidencial (ADR 0033): o mesmo mapa do Brasil (Mapa.tsx, cores e gaveta) por estado,
 * condado ou distrito de votação. Rota /eua/{ano}; na URL: ?estado=pa (abre o estado), ?nivel=condados|distritos,
 * ?sel=ids (seleção, vírgula soma), ?foco=0|1 (Democrata/Republicano) e ?fv=1 (só onde venceu).
 */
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
import { caixaGeo } from '@/lib/projecao';
import { pct, votos } from '@/lib/formato';
import {
  ANOS_US, DATAS_US, ESTADOS_US, NOTA_COLEGIO, buscarArquivoUS, buscarDistritosUS, buscarMalhaEstadoUS, buscarMalhaPaisUS,
  corDaAreaUS, coresUS, somarUS, ufDoFips, vencedorUS, type VotosUS,
} from '@/lib/eua';

type Nivel = 'estados' | 'condados' | 'distritos';

export default function ExploradorEUA({ ano }: { ano: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const ufParam = (params.get('estado') ?? '').toUpperCase();
  const uf = ESTADOS_US[ufParam] ? ufParam : null;
  const nivelParam = params.get('nivel');
  // vários estados juntos por distrito de votação (?so=PA,OH&nivel=distritos, sem ?estado)
  const soBruto = params.get('so');
  const estadosJuntos = !uf && ano >= 2008 && nivelParam === 'distritos' && soBruto && soBruto.split(',').every((x) => /^[A-Z]{2}$/.test(x))
    ? soBruto.split(',').filter((x) => ESTADOS_US[x]).sort() : null;
  const nivel: Nivel = uf
    ? (nivelParam === 'distritos' && ano >= 2008 ? 'distritos' : 'condados')
    : estadosJuntos?.length ? 'distritos' : (nivelParam === 'condados' ? 'condados' : 'estados');
  const selecao = useMemo(() => (params.get('sel') ?? '').split(',').filter(Boolean), [params]);
  const focoParam = params.get('foco');
  const focoNum = focoParam !== null && /^\d+$/.test(focoParam) ? Number(focoParam) : null;
  const focoSoVitorias = params.get('fv') === '1';

  const atualizar = useCallback((mud: Record<string, string | null>) => {
    const q = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(mud)) { if (v === null || v === '') q.delete(k); else q.set(k, v); }
    const s = q.toString();
    router.replace(`${pathname}${s ? `?${s}` : ''}`, { scroll: false });
  }, [params, pathname, router]);
  const hrefDe = useCallback((a: number, estado: string | null = uf, nv: Nivel | null = null) => {
    const q = new URLSearchParams();
    if (estado) q.set('estado', estado.toLowerCase());
    const n = nv ?? (estado === uf ? nivel : null);
    if (n && n !== (estado ? 'condados' : 'estados')) q.set('nivel', n);
    if (focoNum !== null) q.set('foco', String(focoNum));
    const s = q.toString();
    return `/eua/${a}${s ? `?${s}` : ''}`;
  }, [uf, nivel, focoNum]);

  const pref = usePreferencias();
  const daltonico = pref.daltonico;
  const [modoSoma, alternarSoma] = useModoSoma();
  // ?so=ids: só as áreas de dentro das escolhidas, num nível mais fino
  const so = useSo(params);
  const arq = useArquivo(() => buscarArquivoUS(ano), `us:${ano}`);
  const nc = arq.dados?.cands.length ?? 2;
  const foco = focoNum !== null && focoNum < nc ? focoNum : null;
  const coresEsc = useCoresEscolhidas();
  const cores = useMemo(() => coresUS(arq.dados?.cands ?? [{ k: 'D', n: '', s: '' }, { k: 'R', n: '', s: '' }], daltonico), [arq.dados, daltonico, coresEsc.versao]); // eslint-disable-line react-hooks/exhaustive-deps
  const troca = useTrocaDeCor(cores, daltonico, coresEsc, { nome: 'EUA', rotulos: (arq.dados?.cands ?? []).map((c) => (c.s ? `${c.n} (${c.s})` : c.n)) });
  // antes de 2008 não há distritos de votação
  const temDistritos = ano >= 2008;
  const pais = useArquivo(uf ? null : buscarMalhaPaisUS, 'us-malha');
  const estado = useArquivo(uf ? () => buscarMalhaEstadoUS(uf) : null, `us-malha:${uf}`);
  const distritos = useArquivo(uf && nivel === 'distritos' ? () => buscarDistritosUS(uf) : null, `us-vtd:${uf}`);
  const juntos = useArquivo(estadosJuntos?.length
    ? () => Promise.all(estadosJuntos.map((e) => Promise.all([buscarMalhaEstadoUS(e), buscarDistritosUS(e)]).then(([m, d]) => ({ m, d }))))
    : null, `us-juntos:${estadosJuntos?.join(',') ?? ''}`);
  const { larguras, mudar: mudarLargura } = useLarguras();

  const vtdIdx = useMemo(() => {
    if (juntos.dados) {
      const r = new Map<string, [VotosUS, string]>();
      for (const { d } of juntos.dados) {
        const lista = d.v[String(ano)];
        if (lista) d.ids.forEach((id, i) => r.set(id, [lista[i], d.nomes[i]]));
      }
      return r;
    }
    const d = distritos.dados;
    if (!d) return null;
    const lista = d.v[String(ano)];
    if (!lista) return new Map<string, [VotosUS, string]>();
    return new Map(d.ids.map((id, i) => [id, [lista[i], d.nomes[i]] as [VotosUS, string]]));
  }, [distritos.dados, juntos.dados, ano]);

  const malhaBase = useMemo(() => {
    if (estadosJuntos?.length) {
      const j = juntos.dados;
      if (!j) return null;
      const vtds = { type: 'FeatureCollection' as const, features: j.flatMap(({ m }) => m.vtds.features.filter((f) => !/(Z{6}|9{6})$/.test(String(f.id)))) };
      const cond = { type: 'FeatureCollection' as const, features: j.flatMap(({ m }) => m.condados.features) };
      return { municipios: vtds, linhas: cond, bbox: caixaGeo(cond) };
    }
    if (!uf) {
      const m = pais.dados;
      if (!m) return null;
      if (nivel === 'estados') return { municipios: m.estados, linhas: { type: 'FeatureCollection' as const, features: [] }, bbox: m.bbox };
      return { municipios: m.condados, linhas: m.estados, bbox: m.bbox };
    }
    const m = estado.dados;
    if (!m) return null;
    // distritos "ZZZZZZ"/"999999" do censo são água (lagos, baías), sem eleitor
    if (nivel === 'distritos') return { municipios: { ...m.vtds, features: m.vtds.features.filter((f) => !/(Z{6}|9{6})$/.test(String(f.id))) }, linhas: m.condados, bbox: caixaGeo(m.condados) };
    return { municipios: m.condados, linhas: { type: 'FeatureCollection' as const, features: [] }, bbox: caixaGeo(m.condados) };
  }, [uf, nivel, pais.dados, estado.dados, juntos.dados, estadosJuntos?.join(',')]);
  const malha = useMemo(() => (so && !estadosJuntos ? filtrarMalha(malhaBase, so, (f: GeoJSON.Feature) => { const id = String(f.id); return [...so!].some((s) => (/^[A-Z]{2}$/.test(s) ? ufDoFips(id) === s : id.startsWith(s))); }, (f: GeoJSON.Feature) => { const id = String(f.id); return so!.has(id); }) : malhaBase), [malhaBase, so]);

  const a = arq.dados;
  const totalDe = useCallback((id: string): VotosUS | null => {
    if (!a) return null;
    if (nivel === 'estados') { const e = a.estados[id]; return e ? e.slice(0, a.cands.length + 1) : null; }
    if (nivel === 'condados') return a.condados[id] ?? null;
    return vtdIdx?.get(id)?.[0] ?? null;
  }, [a, nivel, vtdIdx]);
  const nomeArea = useCallback((id: string) => {
    if (nivel === 'estados') return ESTADOS_US[id] ?? id;
    if (nivel === 'condados') return a?.nomes[id] ?? id;
    return vtdIdx?.get(id)?.[1] || id;
  }, [nivel, a, vtdIdx]);

  const coresMapa = useMemo(() => {
    if (!malha || !a) return null;
    const m = new Map<string, string>();
    for (const f of malha.municipios.features) {
      const c = corDaAreaUS(totalDe(String(f.id)), cores, foco, focoSoVitorias);
      if (c) m.set(String(f.id), c);
    }
    return m;
  }, [malha, a, totalDe, cores, foco, focoSoVitorias]);
  const vitorias = useMemo(() => {
    const r = new Array<number>(nc).fill(0);
    if (!malha) return r;
    for (const f of malha.municipios.features) {
      const t = totalDe(String(f.id));
      const iv = t && t[0] ? vencedorUS(t) : -1;
      if (iv >= 0) r[iv]++;
    }
    return r;
  }, [malha, totalDe, nc]);

  const total = useMemo<VotosUS | null>(() => {
    if (!a) return null;
    if (selecao.length) return somarUS(selecao.map(totalDe).filter((t): t is VotosUS => !!t));
    // vários estados juntos: o total oficial de cada um (a soma dos distritos deixa de fora o voto sem distrito)
    if (estadosJuntos?.length) return somarUS(estadosJuntos.map((e) => a.estados[e]?.slice(0, a.cands.length + 1)).filter((t): t is VotosUS => !!t));
    if (so && malha) return somarUS(malha.municipios.features.map((f) => totalDe(String(f.id))).filter((t): t is VotosUS => !!t));
    if (!uf) return a.nac;
    const e = a.estados[uf];
    return e ? e.slice(0, a.cands.length + 1) : null;
  }, [a, selecao, totalDe, uf, so, malha]);

  const titulo0 = selecao.length === 1 ? nomeArea(selecao[0])
    : selecao.length > 1 ? `${selecao.length} ${nivel === 'estados' ? 'estados' : nivel === 'condados' ? 'condados' : 'distritos'} somados`
      : uf ? ESTADOS_US[uf] : 'Estados Unidos';
  const contexto = selecao.length === 1 && nivel !== 'estados' ? `${a?.nomes[selecao[0].slice(0, 5)] && nivel === 'distritos' ? `${a.nomes[selecao[0].slice(0, 5)]} · ` : ''}${ESTADOS_US[ufDoFips(selecao[0])] ?? ''}` : null;
  const trilha: { rotulo: string; href?: string; acao?: () => void }[] = [];
  if (uf) trilha.push({ rotulo: 'Estados Unidos', href: hrefDe(ano, null, 'estados') });
  if (selecao.length) trilha.push({ rotulo: uf ? ESTADOS_US[uf] : 'Estados Unidos', acao: () => atualizar({ sel: null }) });

  const ufDe = useCallback((id: string) => (nivel === 'estados' ? id : ufDoFips(id)), [nivel]);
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
    const u = ufDe(id);
    if (!u || u === uf) {
      if (uf && nivel === 'condados' && temDistritos) router.push(`${hrefDe(ano, uf, 'distritos')}`, { scroll: false });
      return;
    }
    const q = new URLSearchParams({ estado: u.toLowerCase() });
    if (nivel === 'condados') q.set('sel', id);
    if (foco !== null) q.set('foco', String(foco));
    router.push(`/eua/${ano}?${q.toString()}`, { scroll: false });
  }, [ufDe, uf, nivel, router, hrefDe, ano, foco, temDistritos]);
  const descrever = useCallback((id: string) => {
    const t = totalDe(id);
    const nome = nomeArea(id);
    const tit = nivel === 'condados' && !uf ? `${nome} (${ufDoFips(id)})` : nome;
    if (!t || !t[0] || !a) return { titulo: tit, linha: 'Sem dado desta eleição' };
    const i = foco ?? Math.max(0, vencedorUS(t));
    return { titulo: tit, linha: `${a.cands[i].n.split(' ').slice(-1)[0]}: ${pct(t[i + 1] / t[0], 1)}` };
  }, [totalDe, nomeArea, nivel, uf, a, foco]);

  const carregando = arq.carregando || (uf ? estado.carregando : pais.carregando) || distritos.carregando || juntos.carregando || !malha;
  const erro = arq.erro || pais.erro || estado.erro || distritos.erro || juntos.erro;
  const idEstado = useId();
  const unidade: [string, string] = nivel === 'estados' ? ['estado', 'estados'] : nivel === 'condados' ? ['condado', 'condados'] : ['distrito', 'distritos'];
  const semDistritos = nivel === 'distritos' && distritos.dados && !distritos.dados.v[String(ano)];
  const fonteUF = uf && a ? a.fontes[uf] : null;
  const deleg = a ? (uf ? (a.estados[uf] ? Object.fromEntries(a.cands.map((c, i) => [c.k, a.estados[uf][1 + a.cands.length + i] ?? 0])) : null) : a.deleg) : null;

  // consulta (como no Brasil): soma, áreas escolhidas vistas num nível mais fino, busca
  const ordemNiveis = uf ? (temDistritos ? ['condados', 'distritos'] : ['condados']) : ['estados', 'condados'];
  const ROT: Record<string, [string, string, string, boolean]> = { estados: ['Estados', 'estado', 'estados', false], condados: ['Condados', 'condado', 'condados', false], distritos: ['Distritos de votação', 'distrito', 'distritos', false] };
  const nomeDeSo = (id: string) => (/^[A-Z]{2}$/.test(id) ? ESTADOS_US[id] ?? id : a?.nomes[id] ?? id);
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
  // consulta em todo o país: as áreas do mapa e qualquer estado ou condado (abre o estado com ele marcado)
  const naTela = useMemo(() => new Set(malha?.municipios.features.map((f) => String(f.id)) ?? []), [malha]);
  const itens = useMemo(() => {
    if (!malha) return null;
    const lista: [string, string, string][] = malha.municipios.features.map((f) => {
      const id = String(f.id);
      return [id, nomeArea(id), nivel === 'estados' ? 'Estados Unidos' : ESTADOS_US[uf ?? ufDoFips(id)] ?? ''];
    });
    for (const [u, nome] of Object.entries(ESTADOS_US)) if (!naTela.has(u)) lista.push([u, nome, 'Estado']);
    for (const [id, nome] of Object.entries(a?.nomes ?? {})) if (!naTela.has(id) && ufDoFips(id)) lista.push([id, nome, `Condado · ${ESTADOS_US[ufDoFips(id)] ?? ''}`]);
    return itensBusca(lista);
  }, [malha, naTela, nomeArea, nivel, uf, a]);
  const consultar = useCallback((id: string) => {
    if (naTela.has(id)) return aoSelecionar(id);
    const u = /^[A-Z]{2}$/.test(id) ? id : ufDoFips(id);
    if (!u) return;
    const q = new URLSearchParams({ estado: u.toLowerCase() });
    if (u !== id) q.set('sel', id);
    if (foco !== null) q.set('foco', String(foco));
    router.push(`/eua/${ano}?${q.toString()}`, { scroll: false });
  }, [naTela, aoSelecionar, router, ano, foco]);

  // slide 1920 × 1080 (ADR 0067)
  const [slide, setSlide] = useState<{ dados: DadosSlide; mapa: { svg: string; w: number; h: number } | null } | null>(null);
  const dadosSlide = (): DadosSlide => {
    const t = total!, base = t[0] || 1;
    return { ano: String(ano), turno: '', pais: 'us', local: titulo, tipo: 'Eleição presidencial', arquivo: `sigoli-eua-${ano}`,
      cands: a!.cands.map((c, i) => ({ c, i, v: t[i + 1] ?? 0 })).filter((x) => x.v > 0).sort((x, y) => y.v - x.v)
        .map((x) => ({ nome: x.c.n, partido: x.c.s, logo: pastaLogo(x.c.s || x.c.k), pct: x.v / base, votos: x.v, cor: cores[x.i]?.['50'] ?? NEUTRO['50'] })) };
  };
  return (
    <div className="app" style={{ '--col-esq': `${larguras.esq}px`, '--col-dir': `${larguras.dir}px` } as React.CSSProperties}>
      <Alcas larguras={larguras} mudar={mudarLargura} />
      <aside className="filtros" aria-label="Filtros">
        <div className="bloco-marca">
          <Link href="/#eua" className="marca" aria-label="Sigoli.TSE, página inicial"><b>Sigoli</b><span>.TSE</span></Link>
          <p className="marca-sub">Estados Unidos · Presidente, até o distrito de votação</p>
        </div>
        <SeletorPais atual="eua" />
        <div className="campo campo-ano">
          <span className="campo-rotulo">Eleição</span>
          <select className="select" aria-label="Ano" value={ano} onChange={(e) => router.push(hrefDe(Number(e.target.value)), { scroll: false })}>
            <optgroup label="Até o distrito de votação">
              {ANOS_US.filter((x) => x >= 2008).map((x) => <option key={x} value={x}>{x}</option>)}
            </optgroup>
            <optgroup label="Por estado e condado (Wikipedia)">
              {ANOS_US.filter((x) => x < 2008).map((x) => <option key={x} value={x}>{x}</option>)}
            </optgroup>
          </select>
        </div>
        <div className="campo campo-onde">
          <label htmlFor={idEstado}>Onde</label>
          <select id={idEstado} className="select" value={uf ?? 'us'}
            onChange={(e) => router.push(hrefDe(ano, e.target.value === 'us' ? null : e.target.value, e.target.value === 'us' ? 'estados' : 'condados'), { scroll: false })}>
            <option value="us">Estados Unidos</option>
            {Object.entries(ESTADOS_US).sort((x, y) => x[1].localeCompare(y[1], 'pt')).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
          </select>
          {uf && a ? (
            <EscolhaUnidade rotulo="Condado" todos="Todos os condados"
              itens={Object.entries(a.nomes).filter(([f]) => f.length === 5 && ufDoFips(f) === uf)}
              valor={so && so.size === 1 && [...so][0].length === 5 ? [...so][0] : ''}
              aoEscolher={(id) => atualizar({ so: id, sel: null, nivel: id && temDistritos ? 'distritos' : 'condados' })} />
          ) : null}
          {!uf && temDistritos ? (
            <SeletorEstados rotulo="Vários estados juntos" nivelFino="distrito de votação"
              itens={Object.entries(ESTADOS_US).map(([k, n]) => [k, n] as [string, string])}
              valor={estadosJuntos?.length ? new Set(estadosJuntos) : null}
              aoAplicar={(ids) => atualizar({ so: ids ? ids.join(',') : null, sel: null, nivel: ids ? 'distritos' : null })} />
          ) : null}
        </div>
        <div className="campo campo-nivel">
          <span className="campo-rotulo">Ver por</span>
          <div className="segmentado nivel" role="group" aria-label="Ver por">
            {uf ? (
              <>
                <button aria-pressed={nivel === 'condados'} onClick={() => atualizar({ nivel: null, sel: null })}>Condados</button>
                <button aria-pressed={nivel === 'distritos'} disabled={!temDistritos} title={temDistritos ? undefined : 'Só de 2008 em diante'} onClick={() => atualizar({ nivel: 'distritos', sel: null })}>Distritos de votação</button>
              </>
            ) : (
              <>
                <button aria-pressed={nivel === 'estados'} onClick={() => atualizar({ nivel: null, sel: null })}>Estados</button>
                <button aria-pressed={nivel === 'condados'} onClick={() => atualizar({ nivel: 'condados', sel: null })}>Condados</button>
              </>
            )}
          </div>
          <p className="marca-sub dica-nivel" style={{ marginTop: 6 }}>
            {uf
              ? 'Clique numa área para ver o resultado; shift + clique soma várias. Dois cliques num condado abrem os distritos de votação.'
              : 'Clique numa área para ver o resultado; shift + clique soma várias. Dois cliques abrem o estado.'}
          </p>
        </div>
        {a && foco === null ? (
          <div className="campo legenda-bloco">
            <span className="campo-rotulo">Vencedor {nivel === 'estados' ? 'no estado' : nivel === 'condados' ? 'no condado' : 'no distrito'}</span>
            <div className="legenda">
              {a.cands.map((c, i) => (vitorias[i] || i < 2 ? <div key={c.k} className="legenda-item"><i style={{ background: cores[i]?.['50'] }} /><span>{c.n}</span></div> : null))}
            </div>
            <p className="marca-sub" style={{ marginTop: 8 }}>Tom mais escuro: vitória com mais votos (de 10% em 10%).</p>
          </div>
        ) : null}
        <FerramentasFiltro
          modoSoma={modoSoma} aoAlternarSoma={alternarSoma} unidades={ROT[nivel][2]} preferencias={pref}
          busca={{ rotulo: 'Consultar', placeholder: 'Condado, estado…', itens, vazio: 'Nada com esse nome', aoEscolher: consultar }}
        />
      </aside>

      <main className="mapa" aria-label={`Mapa da eleição presidencial de ${ano} — ${titulo}`}>
        {malha ? (
          <Mapa
            chave={`us:${uf ?? 'us'}:${nivel}:${so ? [...so].join(',') : ''}`}
            malha={malha}
            cores={coresMapa}
            selecionado={selecao.length === 1 ? selecao[0] : null}
            selecionados={selecao.length > 1 ? selecao : undefined}
            destaque={null}
            mundo={false}
            aoSelecionar={aoSelecionar}
            aoAbrir={aoAbrir}
            descrever={descrever}
            nomeArquivo={`sigoli-eua-${ano}${uf ? `-${uf.toLowerCase()}` : ''}-${nivel}`}
            aoSlide={total && a ? (m) => setSlide({ mapa: m, dados: dadosSlide() }) : undefined}
            tracoArea={nivel === 'distritos' ? TRACO_FINO : undefined}
          />
        ) : null}
        {carregando && !erro ? <Carregando texto={`Carregando a eleição de ${ano}…`} /> : null}
        {semDistritos ? <div className="aviso" role="status" style={{ position: 'absolute', top: 70, left: 20, right: 20 }}><p>Não há resultado por distrito de votação deste estado em {ano}; veja por condado.</p></div> : null}
        <p className="creditos-mapa">{ano >= 2008
          ? <>Malha: Censo dos EUA (distritos de 2020, via Dave&apos;s Redistricting) · Resultados: VEST/UF e Dave&apos;s Redistricting</>
          : <>Malha: condados do Censo dos EUA (2020) · Resultados: Wikipedia (CC BY-SA 4.0), páginas da eleição de {ano} em cada estado</>}</p>
      </main>

      {slide ? <GeradorSlide dados={slide.dados} mapa={slide.mapa} aoFechar={() => setSlide(null)} /> : null}
      <PainelUS
        troca={troca}
        titulo={titulo} trilha={trilha} contexto={contexto} ano={ano} total={total} cands={a?.cands ?? []} cores={cores}
        vitorias={selecao.length ? null : vitorias} unidade={unidade} foco={foco} focoSoVitorias={focoSoVitorias}
        aoFocar={(i) => atualizar({ foco: i === null || i === foco ? null : String(i) })}
        aoMudarFocoSoVitorias={(v) => atualizar({ fv: v ? '1' : null })}
        deleg={selecao.length || so ? null : deleg} nacional={!uf && !selecao.length} faltam={uf && a?.faltam ? a.faltam[uf] ?? null : null}
        fonteUF={fonteUF} erro={!!erro}
        aoAbrirEstado={selecao.length === 1 && nivel === 'estados' ? () => aoAbrir(selecao[0]) : undefined}
        acoes={acoes} resumo={resumo}
      />
    </div>
  );
}

function PainelUS(p: {
  troca: { botao: (i: number, nome: string, partido: string) => React.ReactNode; seletor: React.ReactNode };
  titulo: string; trilha: { rotulo: string; href?: string; acao?: () => void }[]; contexto: string | null; ano: number;
  total: VotosUS | null; cands: { k: string; n: string; s: string }[]; cores: Faixas[];
  vitorias: number[] | null; unidade: [string, string]; foco: number | null; focoSoVitorias: boolean;
  aoFocar: (i: number | null) => void; aoMudarFocoSoVitorias: (v: boolean) => void;
  deleg: Record<string, number> | null; nacional: boolean; faltam: string[] | null; fonteUF: string | null; erro: boolean; aoAbrirEstado?: () => void; acoes: AcaoSelecao[]; resumo: string | null;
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
  const somaCands = t ? p.cands.reduce((x, _, i) => x + (t[i + 1] ?? 0), 0) : 0;
  const linhas = t ? [
    ...p.cands.map((c, i) => ({ i, nome: c.n, meta: c.s, v: t[i + 1] ?? 0, cor: p.cores[i]?.['50'] ?? NEUTRO['50'] })).sort((x, y) => y.v - x.v),
    ...(t[0] - somaCands > 0 ? [{ i: -1, nome: 'Outros candidatos', meta: p.ano >= 2008 ? 'Libertário, Verde, independentes e votos nominais' : 'Partidos menores e votos dispersos', v: t[0] - somaCands, cor: NEUTRO['50'] }] : []),
  ] : [];
  const delegs = p.deleg ? p.cands.map((c, i) => ({ c, i, n: p.deleg![c.k] ?? 0 })).filter((x) => x.n > 0) : [];
  const totalDeleg = delegs.reduce((x, d) => x + d.n, 0);
  const metade = Math.floor(totalDeleg / 2) + 1;
  const ord = t ? p.cands.map((_, i) => t[i + 1] ?? 0).map((v, i) => [v, i]).sort((x, y) => y[0] - x[0]) : [];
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
          <button type="button" className="abrir-cidade" onClick={p.aoAbrirEstado}>Abrir o estado<span>condados e distritos de votação</span></button>
        ) : null}
        <p className="subtitulo">Presidente, {DATAS_US[p.ano]}. Percentuais sobre o total de votos, como nos Estados Unidos.</p>
      </header>

      {p.erro ? <div className="aviso" role="alert"><p>Não foi possível carregar os resultados.</p><p>Verifique sua conexão e recarregue a página.</p></div> : null}

      {p.deleg && totalDeleg ? (
        <div className="cadeiras-es" style={{ margin: '0 20px 14px' }}>
          <p className="campo-rotulo" style={{ margin: '0 0 6px' }}>
            Delegados no colégio eleitoral{p.nacional && totalDeleg ? ` (${p.ano >= 1964 ? 270 : metade} para vencer)` : ''}
          </p>
          <div style={{ display: 'flex', height: 14, borderRadius: 4, overflow: 'hidden', position: 'relative', background: 'var(--borda, #ddd)' }}>
            {delegs.map((d) => <i key={d.c.k} style={{ width: `${(100 * d.n) / totalDeleg}%`, background: p.cores[d.i]?.['50'] }} />)}
            {p.nacional ? <b aria-hidden style={{ position: 'absolute', left: `${(100 * (p.ano >= 1964 ? 270 : metade)) / totalDeleg}%`, top: -2, bottom: -2, width: 2, background: 'var(--text)' }} /> : null}
          </div>
          <p className="num" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0 12px', margin: '6px 0 0', fontWeight: 600 }}>
            {delegs.map((d) => <span key={d.c.k}>{d.c.n.split(' ').slice(-1)[0].replace(')', '')} {d.n}</span>)}
          </p>
          {p.nacional && NOTA_COLEGIO[p.ano] ? <p className="marca-sub" style={{ marginTop: 4 }}>{NOTA_COLEGIO[p.ano]}</p> : null}
        </div>
      ) : null}

      {t ? <dl className="indicadores"><div><dt>Votos</dt><dd className="num">{votos(t[0])}</dd></div><div><dt>Margem</dt><dd className="num">{t[0] && ord.length > 1 && ord[0][0] ? `${p.cands[ord[0][1]].k.length <= 2 ? p.cands[ord[0][1]].k : p.cands[ord[0][1]].n.split(' ').slice(-1)[0]} +${(100 * (ord[0][0] - ord[1][0]) / t[0]).toFixed(1).replace('.', ',')}` : '–'}</dd></div></dl> : null}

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
          const pc = t && t[0] ? l.v / t[0] : 0;
          const venc = l.i >= 0 && p.vitorias ? p.vitorias[l.i] : 0;
          const ini = l.i >= 0 ? l.nome.split(' ').map((x) => x[0]).join('').slice(0, 2).toUpperCase() : '…';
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
        {p.ano < 2008 ? (
          <p>
            Fonte: Wikipedia em inglês (CC BY-SA 4.0): tabela de resultados por estado da página da eleição de {p.ano} e tabelas por
            condado das páginas da eleição em cada estado. Os condados foram ligados aos de hoje pelo nome; condados extintos ou
            renomeados entram no condado atual que os contém quando há correspondência certa, e os criados depois ficam sem dado.
            {p.fonteUF === 'wiki-estado' ? ' Neste estado e ano, a Wikipedia não tem a tabela por condado: só o total do estado.' : ''}
            {p.faltam?.length ? ` Sem par no mapa de hoje: ${p.faltam.join(', ')}.` : ''}
            {p.nacional && p.ano < 1868 ? ' Em alguns estados os delegados eram escolhidos pelo legislativo, sem voto popular.' : ''}
          </p>
        ) : (
        <p>
          Fonte: <a href="https://election.lab.ufl.edu/precinct-data/" target="_blank" rel="noreferrer">Voting and Election Science Team</a> (Universidade
          da Flórida, CC BY 4.0), agregado aos distritos de votação do censo de 2020 por{' '}
          <a href="https://github.com/dra2020/vtd_data" target="_blank" rel="noreferrer">Dave&apos;s Redistricting</a>. Nos anos anteriores a 2020 os
          votos foram redistribuídos dos distritos da época para os de 2020, então o resultado por distrito é uma estimativa; o do estado e o do
          condado são a soma.
          {p.fonteUF === 'tonmcg' ? ' Neste estado e ano, os condados vêm de tonmcg/US_County_Level_Election_Results (sem distritos).' : ''}
          {p.fonteUF === 'oficial' ? ' Neste ano, só o total do estado (Alaska Division of Elections).' : ''}
          {p.nacional ? ' Maine e Nebraska dividem delegados por distrito congressional.' : ''}
        </p>
        )}
      </footer>
    </aside>
  );
}
