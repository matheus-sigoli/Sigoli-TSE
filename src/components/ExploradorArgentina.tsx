'use client';
/**
 * Argentina, eleições presidenciais (ADR 0032): o mesmo mapa do Brasil (Mapa.tsx, cores e gaveta), por departamento
 * ou província. Rotas: /argentina/{eleição}; na URL: ?prov={província}, ?nivel=provincias, ?dep=ids (seleção, vírgula soma),
 * ?foco=índice do candidato, ?fv=1 (só onde venceu) e, na PASO, ?ag=1 (por agrupação, com as listas internas somadas).
 */
import GeradorSlide, { pastaLogo, type DadosSlide } from './GeradorSlide';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useCoresEscolhidas, useTrocaDeCor } from './SeletorCor';
import Mapa from './Mapa';
import SeletorPais from './SeletorPais';
import { AcoesSelecao, FerramentasFiltro, SeletorEstados, filtrarMalha, itensBusca, resumoSoma, useModoSoma, usePreferencias, useSo, type AcaoSelecao } from './Consulta';
import Carregando from './Carregando';
import { Alcas, useLarguras } from './Colunas';
import { textoSobre, TRACO_FINO } from '@/lib/cores';
import { useArquivo } from '@/lib/dados';
import { caixaGeo } from '@/lib/projecao';
import { pct, votos } from '@/lib/formato';
import {
  ELEICOES_AR, PROVINCIAS_AR, buscarAMBA, buscarArquivoAR, buscarCirc, buscarMalhaAMBA, buscarMalhaAR, buscarMalhaCirc, corDaAreaAR, coresAR, eleicaoAR, irmasAR, linhasAR, nomeProvinciaAR,
  porAgrupacao, provinciaARPorSlug, somarAR, totalUni, type LinhaAR, type OndeAR, type TotalAR,
} from '@/lib/argentina';

const iniciais = (s: string) => {
  const p = s.replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/).filter((x) => !/^(de|del|la|las|los|y|por|el|para)$/i.test(x));
  if (p.length === 1) return p[0].slice(0, 3).toUpperCase();
  return p.map((x) => x[0]).join('').slice(0, 3).toUpperCase();
};
const sobrenome = (n: string) => {
  const p = n.split(/\s+/);
  return p.length > 1 && !/^(Partido|Unión|Frente|Movimiento|UCR|Alianza|Mov\.)/.test(n) ? p.slice(-1)[0].replace(/^\(h\)$/, p.slice(-2)[0]) : n;
};

export default function ExploradorArgentina({ eleicao }: { eleicao: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const codProv = provinciaARPorSlug(params.get('prov') ?? '');
  const onde = useMemo<OndeAR>(() => (codProv ? { tipo: 'prov', cod: codProv } : { tipo: 'ar' }), [codProv]);
  const el = eleicaoAR(eleicao)!;
  const nivelUrl = params.get('nivel');
  // circuitos e radios: só o AMBA (Capital + 40 partidos), nas eleições com o atlas do 257arg (ADR 0038)
  // 1916, 1931 e 1951: só por província (tabelas da Wikipedia; ADR 0040)
  const soProv = ['1916', '1931', '1951'].includes(el.slug);
  // circuitos no país todo: uma província por vez (DINE por mesa + desenhos de 2021; ADR 0041)
  // ou várias províncias juntas: Argentina com ?so=06,14&nivel=circuitos
  const soCirc = params.get('so');
  const temCirc = (p: string) => !el.circProvs || el.circProvs.includes(p);
  const provsCirc = !el.circ || nivelUrl !== 'circuitos' ? []
    : onde.tipo === 'prov' ? (temCirc(onde.cod) ? [onde.cod] : [])
      : soCirc && soCirc.split(',').every((x) => x.length === 2) ? soCirc.split(',').filter((x) => PROVINCIAS_AR[x] && temCirc(x)).sort() : [];
  const circPais = provsCirc.length > 0;
  const nivel: 'departamentos' | 'provincias' | 'circuitos' | 'radios' = nivelUrl === 'provincias' || soProv ? 'provincias'
    : circPais ? 'circuitos'
    : el.amba && (nivelUrl === 'radios' || (nivelUrl === 'circuitos' && el.slug !== '2003')) ? nivelUrl : 'departamentos';
  const amba = !circPais && (nivel === 'circuitos' || nivel === 'radios');
  const sub = amba || circPais;
  const selecao = useMemo(() => (params.get('dep') ?? '').split(',').filter(Boolean), [params]);
  // ?dc=departamentos: só os circuitos deles, como os locais de votação de uma cidade no Brasil (ADR 0148)
  const dc = useMemo(() => (circPais && params.get('dc') ? new Set(params.get('dc')!.split(',')) : null), [circPais, params]);
  const focoParam = params.get('foco');
  const focoSoVitorias = params.get('fv') === '1';
  const agrupar = el.tipo === 'paso' && params.get('ag') === '1';

  const atualizar = useCallback((mud: Record<string, string | null>) => {
    const q = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(mud)) { if (v === null || v === '') q.delete(k); else q.set(k, v); }
    const s = q.toString();
    router.replace(`${pathname}${s ? `?${s}` : ''}`, { scroll: false });
  }, [params, pathname, router]);
  const hrefDe = useCallback((slug: string, o: OndeAR = onde) => {
    const q = new URLSearchParams();
    if (o.tipo === 'prov') q.set('prov', PROVINCIAS_AR[o.cod][1]);
    if (nivel === 'provincias' && o.tipo === 'ar') q.set('nivel', 'provincias');
    if (amba && eleicaoAR(slug)?.amba && (nivel === 'radios' || slug !== '2003')) { q.delete('prov'); q.set('nivel', nivel); }
    if (circPais && o.tipo === 'prov' && eleicaoAR(slug)?.circ) q.set('nivel', 'circuitos');
    const s = q.toString();
    return `/argentina/${slug}${s ? `?${s}` : ''}`;
  }, [onde, nivel, amba, circPais]);

  const pref = usePreferencias();
  const daltonico = pref.daltonico;
  const [modoSoma, alternarSoma] = useModoSoma();
  // ?so=ids: só os municípios/departamentos das províncias escolhidas
  const so = useSo(params);

  const bruto = useArquivo(() => buscarArquivoAR(eleicao), `ar:${eleicao}`);
  const arq = useMemo(() => (bruto.dados ? (agrupar ? porAgrupacao(bruto.dados) : bruto.dados) : null), [bruto.dados, agrupar]);
  const nomeMalha = bruto.dados?.malha ?? null;
  const malhaAR = useArquivo(nomeMalha && !amba ? () => buscarMalhaAR(nomeMalha) : null, `ar-malha:${amba ? '' : nomeMalha}`);
  const ambaArq0 = useArquivo(amba ? () => buscarAMBA(eleicao) : null, `ar-amba:${amba ? eleicao : ''}`);
  const ambaMalha = useArquivo(amba ? () => buscarMalhaAMBA(eleicao) : null, `ar-amba-malha:${amba ? eleicao : ''}`);
  const codCirc = provsCirc.join(',');
  const circArq = useArquivo(codCirc ? () => Promise.all(provsCirc.map((p) => buscarCirc(eleicao, p))).then((ls) => ({
    ...ls[0], uni: Object.assign({}, ...ls.map((l) => l.uni)), nomes: Object.assign({}, ...ls.map((l) => l.nomes)), p: Object.assign({}, ...ls.map((l) => l.p)),
  })) : null, `ar-circ:${codCirc ? `${eleicao}:${codCirc}` : ''}`);
  const circMalha = useArquivo(codCirc ? () => Promise.all(provsCirc.map(buscarMalhaCirc)).then((ls) => ({
    circuitos: { type: 'FeatureCollection' as const, features: ls.flatMap((l) => l.circuitos.features) },
  })) : null, `ar-circ-malha:${codCirc}`);
  // AMBA ou circuitos da província: o mesmo formato (unidades, nomes e a seção/partido de cada uma)
  const ambaArq = circPais ? circArq : ambaArq0;
  // PASO por agrupação: as linhas do AMBA passam pela mesma soma das listas
  const ambaUni = useMemo(() => {
    const u = ambaArq.dados?.uni;
    if (!u || !bruto.dados) return null;
    return agrupar ? porAgrupacao({ ...bruto.dados, uni: u }).uni : u;
  }, [ambaArq.dados, bruto.dados, agrupar]);
  const { larguras, mudar: mudarLargura } = useLarguras();

  const n = arq?.cands.length ?? 0;
  const coresEsc = useCoresEscolhidas();
  const cores = useMemo(() => (arq ? coresAR(arq, daltonico) : []), [arq, daltonico, coresEsc.versao]); // eslint-disable-line react-hooks/exhaustive-deps
  const troca = useTrocaDeCor(cores, daltonico, coresEsc, { nome: 'Argentina', rotulos: arq?.cands.map((c) => (c.s ? `${c.n} (${c.s})` : c.n)) ?? [] });
  const foco = focoParam !== null && Number(focoParam) < n ? Number(focoParam) : null;

  const malhaBase = useMemo(() => {
    if (amba) {
      const m = ambaMalha.dados;
      if (!m || !arq) return null;
      return { municipios: nivel === 'radios' ? m.radios : m.circuitos, linhas: m.partidos, bbox: m.bbox };
    }
    const m = malhaAR.dados;
    if (!m || !arq) return null;
    if (circPais) {
      const c = circMalha.dados;
      if (!c) return null;
      const fc = dc ? { type: 'FeatureCollection' as const, features: c.circuitos.features.filter((f) => dc.has(String(f.properties?.d))) } : c.circuitos;
      return { municipios: fc, linhas: { type: 'FeatureCollection' as const, features: m.departamentos.features.filter((f) => (dc ? dc.has(String(f.id)) : provsCirc.includes(String(f.properties?.p)))) }, bbox: caixaGeo(fc) };
    }
    const naProv = (p: unknown) => onde.tipo === 'ar' || p === onde.cod;
    if (nivel === 'provincias') {
      const fc = { type: 'FeatureCollection' as const, features: m.provincias.features.filter((f) => naProv(String(f.id))) };
      return { municipios: fc, linhas: { type: 'FeatureCollection' as const, features: [] }, bbox: onde.tipo === 'ar' ? m.bbox : caixaGeo(fc) };
    }
    const fc = { type: 'FeatureCollection' as const, features: m.departamentos.features.filter((f) => naProv(f.properties?.p)) };
    return {
      municipios: fc,
      linhas: { type: 'FeatureCollection' as const, features: m.provincias.features.filter((f) => naProv(String(f.id))) },
      bbox: onde.tipo === 'ar' ? m.bbox : caixaGeo(fc),
    };
  }, [malhaAR.dados, ambaMalha.dados, circMalha.dados, amba, circPais, codCirc, arq, nivel, onde, dc]);
  const malha = useMemo(() => (so ? filtrarMalha(malhaBase, so, (f) => so.has(String(f.id).slice(0, 2)), (f) => so.has(String(f.id))) : malhaBase), [malhaBase, so]);

  const totalDe = useCallback((id: string): TotalAR | null => {
    if (!arq) return null;
    if (nivel === 'provincias') return arq.prov[id] ?? null;
    const lin = sub ? ambaUni?.[id] : arq.uni[id];
    return lin ? totalUni(lin, arq.cands.length) : null;
  }, [arq, nivel, sub, ambaUni]);

  const coresMapa = useMemo(() => {
    if (!malha || !arq) return null;
    const m = new Map<string, string>();
    for (const f of malha.municipios.features) {
      const c = corDaAreaAR(totalDe(String(f.id)), cores, foco, focoSoVitorias);
      if (c) m.set(String(f.id), c);
    }
    return m;
  }, [malha, arq, totalDe, cores, foco, focoSoVitorias]);

  const vitorias = useMemo(() => {
    const r = new Map<number, number>();
    if (!malha || !arq) return r;
    for (const f of malha.municipios.features) {
      const t = totalDe(String(f.id));
      if (!t) continue;
      let max = 0, iv = -1;
      for (let i = 0; i < n; i++) if ((t.v[i] ?? 0) > max) { max = t.v[i]; iv = i; }
      if (iv >= 0) r.set(iv, (r.get(iv) ?? 0) + 1);
    }
    return r;
  }, [malha, arq, totalDe, n]);

  const total = useMemo<TotalAR | null>(() => {
    if (!arq) return null;
    if (selecao.length) return somarAR(selecao.map(totalDe).filter((t): t is TotalAR => !!t), n);
    if (dc) return somarAR([...dc].map((d) => (arq.uni[d] ? totalUni(arq.uni[d], n) : null)).filter((t): t is TotalAR => !!t), n);
    if (circPais && onde.tipo === 'ar') return somarAR(provsCirc.map((p) => arq.prov[p]).filter((t): t is TotalAR => !!t), n);
    if ((so || amba) && malha) return somarAR(malha.municipios.features.map((f) => totalDe(String(f.id))).filter((t): t is TotalAR => !!t), n);
    if (onde.tipo === 'ar') return arq.nac;
    return arq.prov[onde.cod] ?? null;
  }, [arq, selecao, totalDe, onde, n, so, malha, dc]);
  const linhas = useMemo(() => (arq && total ? linhasAR(arq, cores, total) : []), [arq, cores, total]);

  const nomeArea = useCallback((id: string) => (nivel === 'provincias' ? nomeProvinciaAR(id) : sub ? ambaArq.dados?.nomes[id] ?? id : arq?.nomes[id] ?? id), [nivel, arq, sub, ambaArq.dados]);
  const rotNivel: Record<typeof nivel, [string, string]> = { provincias: ['província', 'províncias'], departamentos: ['departamento', 'departamentos'], circuitos: ['circuito', 'circuitos'], radios: ['radio censal', 'radios censais'] };
  const provDe = useCallback((id: string) => (nivel === 'provincias' ? id : id.slice(0, 2)), [nivel]);
  const titulo0 = selecao.length === 1 ? nomeArea(selecao[0])
    : selecao.length > 1 ? `${selecao.length} ${rotNivel[nivel][1]} somados`
      : amba ? 'Grande Buenos Aires (AMBA)' : onde.tipo === 'ar' ? 'Argentina' : nomeProvinciaAR(onde.cod);
  const trilha: { rotulo: string; href?: string; acao?: () => void }[] = [];
  if (onde.tipo !== 'ar') trilha.push({ rotulo: 'Argentina', href: hrefDe(eleicao, { tipo: 'ar' }) });
  if (selecao.length) trilha.push({ rotulo: amba ? 'AMBA' : onde.tipo === 'ar' ? 'Argentina' : nomeProvinciaAR(onde.cod), acao: () => atualizar({ dep: null }) });
  if (onde.tipo === 'ar' && selecao.length) trilha.splice(0, trilha.length - 1);
  const contexto = selecao.length === 1 && circPais ? [ambaArq.dados?.p[selecao[0]], nomeProvinciaAR(selecao[0].slice(0, 2))].filter(Boolean).join(', ')
    : selecao.length === 1 && amba ? ambaArq.dados?.p[selecao[0]] || null
    : selecao.length === 1 && nivel === 'departamentos' ? nomeProvinciaAR(provDe(selecao[0])) : null;

  const aoSelecionar = useCallback((id: string | null, somarSel?: boolean) => {
    if (!id) return atualizar({ dep: null });
    if (somarSel || modoSoma) {
      const s = new Set(selecao);
      if (s.has(id)) s.delete(id); else s.add(id);
      return atualizar({ dep: [...s].join(',') || null });
    }
    atualizar({ dep: selecao.length === 1 && selecao[0] === id ? null : id });
  }, [selecao, atualizar, modoSoma]);
  const extraQ = `${agrupar ? '&ag=1' : ''}${foco !== null ? `&foco=${foco}` : ''}`;
  const aoAbrir = useCallback((id: string) => {
    if (sub || soProv) return;
    const prov = provDe(id);
    if (onde.tipo === 'prov' && onde.cod === prov) {
      if (nivel === 'departamentos' && el.circ && temCirc(prov)) atualizar({ nivel: 'circuitos', dc: id, dep: null });
      return;
    }
    router.push(`/argentina/${eleicao}?prov=${PROVINCIAS_AR[prov][1]}${nivel === 'departamentos' ? `&dep=${id}` : ''}${extraQ}`, { scroll: false });
  }, [provDe, onde, router, eleicao, nivel, extraQ, sub, soProv, el.circ, temCirc, atualizar]);
  const descrever = useCallback((id: string) => {
    const t = totalDe(id);
    const nome = nomeArea(id);
    if (!t || !arq) return { titulo: nome, linha: 'Sem resultado nesta eleição (território nacional sem voto, ou sem dado na fonte)' };
    const pos = t.v.reduce((a, b) => a + b, 0);
    let iv = 0;
    for (let i = 0; i < n; i++) if ((t.v[i] ?? 0) > (t.v[iv] ?? 0)) iv = i;
    const c = arq.cands[foco ?? iv];
    const parte = `${sobrenome(c.n)}: ${pct((t.v[foco ?? iv] ?? 0) / (pos || 1), 1)}`;
    const titulo = sub ? `${nome}${ambaArq.dados?.p[id] && !nome.includes('Comuna') ? ` (${ambaArq.dados.p[id]})` : ''}`
      : nivel === 'departamentos' && onde.tipo === 'ar' ? `${nome} (${nomeProvinciaAR(provDe(id))})` : nome;
    return { titulo, linha: nivel === 'radios' ? `${parte} (estimativa)` : parte };
  }, [totalDe, nomeArea, arq, foco, nivel, onde, provDe, n, sub, ambaArq.dados]);

  const carregando = bruto.carregando || malhaAR.carregando || ambaArq.carregando || ambaMalha.carregando || circMalha.carregando || !malha;
  const erro = bruto.erro || malhaAR.erro || ambaArq.erro || ambaMalha.erro || circMalha.erro;
  const idOnde = useId();
  const irmas = irmasAR(eleicao);

  // consulta (como no Brasil): soma, províncias escolhidas vistas por departamentos, busca
  const titulo = !selecao.length && dc ? [...dc].map((d) => arq?.nomes[d] ?? d).join(' + ') : !selecao.length && so ? (so.size === 1 ? nomeProvinciaAR([...so][0]) : `${so.size} províncias escolhidas`) : titulo0;
  const resumo = selecao.length > 1 ? resumoSoma(selecao.map(nomeArea), modoSoma) : !selecao.length && so && so.size > 1 ? [...so].map(nomeProvinciaAR).join(' + ') : null;
  const acoes: AcaoSelecao[] = [];
  if (selecao.length && nivel === 'provincias') acoes.push({
    rotulo: selecao.length === 1 ? 'Ver esta província por departamentos' : `Ver estas ${selecao.length} províncias por departamentos`,
    detalhe: 'só os de dentro no mapa, somados no painel',
    acao: () => atualizar({ so: selecao.join(','), dep: null, nivel: null }),
  });
  // departamentos marcados → os circuitos deles (ADR 0148)
  const provsSel = [...new Set(selecao.map((d) => d.slice(0, 2)))];
  if (selecao.length && nivel === 'departamentos' && el.circ && provsSel.every(temCirc)) acoes.push({
    rotulo: selecao.length === 1 ? 'Ver este departamento por circuitos' : `Ver estes ${selecao.length} departamentos por circuitos`,
    detalhe: 'como os locais de votação de uma cidade',
    acao: () => atualizar(provsSel.length === 1 ? { prov: PROVINCIAS_AR[provsSel[0]][1], so: null, nivel: 'circuitos', dc: selecao.join(','), dep: null } : { prov: null, so: provsSel.join(','), nivel: 'circuitos', dc: selecao.join(','), dep: null }),
  });
  if (dc) acoes.push({ rotulo: 'Mostrar todos os circuitos', detalhe: 'da província inteira', acao: () => atualizar({ dc: null, dep: null }) });
  if (so) acoes.push({ rotulo: 'Mostrar todos os departamentos', detalhe: `agora: só dentro de ${so.size === 1 ? nomeProvinciaAR([...so][0]) : `${so.size} províncias`}`, acao: () => atualizar({ so: null, dep: null }) });
  // consulta em todo o país: as áreas do mapa e qualquer província ou departamento (abre a província com ele marcado)
  const naTela = useMemo(() => new Set(malha?.municipios.features.map((f) => String(f.id)) ?? []), [malha]);
  const itens = useMemo(() => {
    if (!malha) return null;
    const lista: [string, string, string][] = malha.municipios.features.map((f) => {
      const id = String(f.id);
      return [id, nomeArea(id), nivel === 'provincias' ? 'Argentina' : sub ? ambaArq.dados?.p[id] || (amba ? 'AMBA' : nomeProvinciaAR(id.slice(0, 2))) : nomeProvinciaAR(id.slice(0, 2))];
    });
    for (const p of Object.keys(PROVINCIAS_AR)) if (!naTela.has(p)) lista.push([p, nomeProvinciaAR(p), 'Província']);
    for (const [id, nome] of Object.entries(arq?.nomes ?? {})) if (!naTela.has(id) && PROVINCIAS_AR[id.slice(0, 2)]) lista.push([id, nome, `Departamento · ${nomeProvinciaAR(id.slice(0, 2))}`]);
    return itensBusca(lista);
  }, [malha, naTela, nomeArea, nivel, sub, amba, ambaArq.dados, arq]);
  const consultar = useCallback((id: string) => {
    if (naTela.has(id)) return aoSelecionar(id);
    const prov = id.slice(0, 2);
    if (!PROVINCIAS_AR[prov]) return;
    router.push(`/argentina/${eleicao}?prov=${PROVINCIAS_AR[prov][1]}${id.length > 2 ? `&dep=${id}` : ''}${extraQ}`, { scroll: false });
  }, [naTela, aoSelecionar, router, eleicao, extraQ]);

  // slide 1920 × 1080 (ADR 0067)
  const [slide, setSlide] = useState<{ dados: DadosSlide; mapa: { svg: string; w: number; h: number } | null } | null>(null);
  const dadosSlide = (): DadosSlide => {
    return { ano: el.data.slice(-4), turno: el.tipo === 'segundo' ? 'Segundo turno (balotaje)' : el.tipo === 'paso' ? 'PASO' : '', pais: 'ar', local: titulo,
      tipo: 'Eleição presidencial', arquivo: `sigoli-argentina-${eleicao}`,
      cands: linhas.filter((l) => l.cand).map((l) => ({ nome: l.cand!.n, partido: l.cand!.s, logo: pastaLogo(l.cand!.s || l.cand!.k), pct: l.pct, votos: l.votos, cor: l.faixas['50'] })) };
  };
  return (
    <div className="app" style={{ '--col-esq': `${larguras.esq}px`, '--col-dir': `${larguras.dir}px` } as React.CSSProperties}>
      <Alcas larguras={larguras} mudar={mudarLargura} />
      <aside className="filtros" aria-label="Filtros">
        <div className="bloco-marca">
          <Link href="/#argentina" className="marca" aria-label="Sigoli.TSE, página inicial">
            <b>Sigoli</b><span>.TSE</span>
          </Link>
          <p className="marca-sub">Argentina · Presidente, departamento por departamento</p>
        </div>
        <SeletorPais atual="argentina" />
        <div className="campo campo-ano">
          <span className="campo-rotulo">Eleição</span>
          <SeletorEleicaoAR atual={eleicao} hrefDe={(s) => hrefDe(s)} />
        </div>
        <div className="campo campo-onde">
          <label htmlFor={idOnde}>Onde</label>
          <select
            id={idOnde} className="select"
            value={onde.tipo === 'ar' ? 'ar' : onde.cod} disabled={amba || soProv}
            onChange={(e) => router.push(hrefDe(eleicao, e.target.value === 'ar' ? { tipo: 'ar' } : { tipo: 'prov', cod: e.target.value }), { scroll: false })}
          >
            <option value="ar">Argentina</option>
            {Object.entries(PROVINCIAS_AR).sort((a, b) => a[1][0].localeCompare(b[1][0], 'es')).map(([cod, p]) => (
              <option key={cod} value={cod}>{p[0]}</option>
            ))}
          </select>
          {onde.tipo === 'ar' && el.circ ? (
            <SeletorEstados rotulo="Várias províncias juntas" nivelFino="circuito"
              itens={Object.entries(PROVINCIAS_AR).filter(([k]) => temCirc(k)).map(([k, p]) => [k, p[0]] as [string, string])}
              valor={circPais ? new Set(provsCirc) : null}
              aoAplicar={(ids) => atualizar({ so: ids ? ids.join(',') : null, sel: null, dep: null, nivel: ids ? 'circuitos' : null })} />
          ) : null}
        </div>
        <div className="campo campo-nivel">
          <span className="campo-rotulo">Ver por</span>
          <div className="segmentado nivel" role="group" aria-label="Ver por">
            <button aria-pressed={nivel === 'departamentos'} disabled={soProv} title={soProv ? 'Nesta eleição só há o resultado por província' : undefined} onClick={() => atualizar({ nivel: null, dep: null, dc: null })}>Departamentos</button>
            <button aria-pressed={nivel === 'provincias'} disabled={onde.tipo === 'prov'} onClick={() => atualizar({ nivel: 'provincias', dep: null, dc: null })}>Províncias</button>
            {el.circ ? (
              <button
                aria-pressed={circPais} disabled={(onde.tipo !== 'prov' && !circPais) || (onde.tipo === 'prov' && !temCirc(onde.cod))}
                title={onde.tipo === 'prov' && !temCirc(onde.cod) ? 'Nesta eleição não há os circuitos desta província' : onde.tipo !== 'prov' && !circPais ? 'Escolha uma província em "Onde" (ou várias em "Várias províncias juntas") para ver os circuitos' : undefined}
                onClick={() => atualizar({ nivel: 'circuitos', dep: null, so: null, dc: null })}
              >Circuitos</button>
            ) : null}
          </div>
          {el.amba ? (
            <div className="segmentado nivel" role="group" aria-label="Grande Buenos Aires" style={{ marginTop: 8 }}>
              {el.slug !== '2003' ? <button aria-pressed={amba && nivel === 'circuitos'} onClick={() => atualizar({ nivel: 'circuitos', dep: null, prov: null, so: null })}>Circuitos (AMBA)</button> : null}
              <button aria-pressed={nivel === 'radios'} onClick={() => atualizar({ nivel: 'radios', dep: null, prov: null, so: null })}>Radios (AMBA)</button>
            </div>
          ) : null}
          {el.tipo === 'paso' ? (
            <div className="segmentado nivel" role="group" aria-label="Na PASO, mostrar" style={{ marginTop: 8 }}>
              <button aria-pressed={!agrupar} onClick={() => atualizar({ ag: null, foco: null })}>Pré-candidatos</button>
              <button aria-pressed={agrupar} onClick={() => atualizar({ ag: '1', foco: null })}>Agrupações</button>
            </div>
          ) : null}
          <p className="marca-sub dica-nivel" style={{ marginTop: 6 }}>
            {nivel === 'radios'
              ? 'Grande Buenos Aires por radio censal: estimativa do 257arg (votos de cada circuito repartidos pelas escolas e pelos radios ao redor), não resultado observado. Shift + clique soma vários.'
              : circPais
              ? (el.circProvs ? 'Por circuito eleitoral: mapa do acervo Sigoli.TSE (resultado oficial somado por circuito), só nas províncias que ele traz. Shift + clique soma vários.' : 'Por circuito eleitoral: resultado oficial da DINE (escrutínio provisório, mesa por mesa) somado por circuito. Shift + clique soma vários.')
              : nivel === 'circuitos'
              ? 'Grande Buenos Aires por circuito eleitoral: resultado oficial somado por circuito. Shift + clique soma vários.'
              : nivel === 'provincias'
              ? 'Clique numa província para ver o resultado dela; dois cliques abrem os departamentos.'
              : 'Clique num departamento para ver o resultado dele; shift + clique soma vários. Dois cliques abrem a província.'}
          </p>
        </div>
        {arq && foco === null ? (
          <div className="campo legenda-bloco">
            <span className="campo-rotulo">Vencedor {nivel === 'provincias' ? 'na província' : nivel === 'radios' ? 'no radio censal' : nivel === 'circuitos' ? 'no circuito' : 'no departamento'}</span>
            <div className="legenda">
              {linhas.filter((l) => l.cand && vitorias.get(l.i)).sort((a, b) => (vitorias.get(b.i) ?? 0) - (vitorias.get(a.i) ?? 0)).slice(0, 10).map((l) => (
                <div key={l.i} className="legenda-item"><i style={{ background: l.faixas['50'] }} /><span>{l.cand!.n}</span></div>
              ))}
            </div>
            <p className="marca-sub" style={{ marginTop: 8 }}>Tom mais escuro: vitória com mais votos (de 10% em 10%).</p>
          </div>
        ) : null}
        <FerramentasFiltro
          modoSoma={modoSoma} aoAlternarSoma={alternarSoma} unidades={rotNivel[nivel][1]} preferencias={pref}
          busca={{ rotulo: 'Consultar', placeholder: `${rotNivel[nivel][0].charAt(0).toUpperCase() + rotNivel[nivel][0].slice(1)}, departamento, província…`, itens, vazio: 'Nada com esse nome', aoEscolher: consultar }}
        />
      </aside>

      <main className="mapa" aria-label={`Mapa da eleição presidencial — ${titulo}`}>
        {malha ? (
          <Mapa
            chave={`ar:${nomeMalha}:${nivel}:${onde.tipo === 'ar' ? 'ar' : onde.cod}:${so ? [...so].join(',') : ''}`}
            malha={malha}
            cores={coresMapa}
            selecionado={selecao.length === 1 ? selecao[0] : null}
            selecionados={selecao.length > 1 ? selecao : undefined}
            destaque={null}
            mundo={false}
            aoSelecionar={aoSelecionar}
            aoAbrir={aoAbrir}
            descrever={descrever}
            nomeArquivo={`sigoli-argentina-${eleicao}${agrupar ? '-agrupacoes' : ''}${onde.tipo === 'prov' && !amba ? `-${PROVINCIAS_AR[onde.cod][1]}` : ''}${nivel !== 'departamentos' ? `-${amba ? `amba-${nivel}` : nivel}` : ''}`}
            aoSlide={total && linhas.length ? (m) => setSlide({ mapa: m, dados: dadosSlide() }) : undefined}
            tracoArea={nivel === 'radios' || nivel === 'circuitos' ? TRACO_FINO : undefined}
          />
        ) : null}
        {carregando && !erro ? <Carregando texto={`Carregando a eleição de ${el.data}…`} /> : null}
        <p className="creditos-mapa">
          {circPais
            ? <>Circuitos de 2021: <a href="https://github.com/tartagalensis/circuitos_electorales_AR" target="_blank" rel="noreferrer">tartagalensis/circuitos_electorales_AR</a> (CC BY 4.0) · Resultados: {el.circProvs ? 'mapa «Argentina 2003 a 2023 por circuito» do acervo Sigoli.TSE' : 'DINE, escrutínio provisório por mesa'}</>
            : amba
            ? <>Radios censais {ambaArq.dados?.censo ?? ''}: Rodríguez (CEUR-CONICET), CC BY 2.5 AR · Circuitos e estimativa por radio: <a href="https://github.com/azha2005/257arg" target="_blank" rel="noreferrer">257arg</a> (DINE, PolAr de Andy Tow) · CC BY 4.0</>
            : 'Malha: IGN (via geoBoundaries) e departamentos históricos de Rodríguez e De Grande (CEUR-CONICET) · Resultados: 257arg'}
        </p>
      </main>

      {slide ? <GeradorSlide dados={slide.dados} mapa={slide.mapa} aoFechar={() => setSlide(null)} /> : null}
      <PainelAR
        troca={troca}
        titulo={titulo}
        trilha={trilha}
        contexto={contexto}
        abas={irmas.map((x) => ({ rotulo: x.aba, href: hrefDe(x.slug), atual: x.slug === eleicao }))}
        data={el.data}
        tipo={el.tipo}
        agrupar={agrupar}
        total={total}
        linhas={linhas}
        vitorias={selecao.length ? null : vitorias}
        unidade={rotNivel[nivel]}
        nota={circPais && el.circProvs ? 'Por circuito eleitoral: mapa «Argentina 2003 a 2023 por circuito» do acervo Sigoli.TSE, com os votos de cada candidato (sem eleitores, brancos e nulos por circuito). Onde o mapa só tem o total do departamento, a área fica em cinza; o total da província é o oficial.' : circPais ? 'Por circuito eleitoral: resultado oficial da DINE (escrutínio provisório, mesa por mesa) somado por circuito. Desenhos de 2021: circuitos criados depois foram somados ao circuito de origem; circuitos sem desenho ficam fora do mapa, mas os votos seguem no total da província.' : nivel === 'radios' ? 'Por radio censal: estimativa do 257arg, não resultado observado. Os votos de cada circuito foram repartidos entre as escolas de votação e delas entre os radios ao redor (peso 1/distância²); só a soma por circuito e por partido é exata.' : nivel === 'circuitos' ? 'Por circuito eleitoral: resultado oficial (DINE; PolAr até 2009) somado por circuito, Grande Buenos Aires.' : null}
        foco={foco}
        focoSoVitorias={focoSoVitorias}
        aoFocar={(i) => atualizar({ foco: i === null || i === foco ? null : String(i) })}
        aoMudarFocoSoVitorias={(v) => atualizar({ fv: v ? '1' : null })}
        erro={!!erro}
        fonte={arq?.fonte ?? ''}
        nacional={onde.tipo === 'ar' && !selecao.length && !amba}
        aoAbrirProvincia={selecao.length === 1 && nivel === 'provincias' && onde.tipo !== 'prov' ? () => aoAbrir(selecao[0]) : undefined}
        acoes={acoes} resumo={resumo}
      />
    </div>
  );
}

function SeletorEleicaoAR({ atual, hrefDe }: { atual: string; hrefDe: (s: string) => string }) {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => { if (!caixa.current?.contains(e.target as Node)) setAberto(false); };
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false); };
    document.addEventListener('pointerdown', fora);
    document.addEventListener('keydown', tecla);
    caixa.current?.querySelector<HTMLElement>('[aria-current="page"]')?.focus();
    return () => { document.removeEventListener('pointerdown', fora); document.removeEventListener('keydown', tecla); };
  }, [aberto]);
  const el = eleicaoAR(atual)!;
  // no seletor, um botão por ano (1973 teve duas eleições); o 2º turno e a PASO ficam nas abas do painel
  const anos = ELEICOES_AR.filter((e) => e.tipo === 'presidente');
  const periodos = [...new Set(anos.map((e) => e.periodo))];
  const doAno = (e: (typeof anos)[number]) => (el.ano === e.ano && (e.ano !== 1973 || e.slug === atual));
  return (
    <div className="seletor-ano" ref={caixa}>
      <button type="button" className="seletor-ano-botao" aria-haspopup="true" aria-expanded={aberto} onClick={() => setAberto((v) => !v)}>
        <strong>{el.ano}</strong>
        <span>{el.tipo === 'presidente' && el.aba === 'Presidente' ? '' : `${el.aba} · `}{el.periodo}</span>
        <i aria-hidden="true">▾</i>
      </button>
      {aberto ? (
        <div className="seletor-ano-painel" role="dialog" aria-label="Escolher a eleição">
          {periodos.map((p) => (
            <section key={p}>
              <h3>{p}</h3>
              <div className="seletor-ano-grade seletor-ano-grade-largo">
                {anos.filter((e) => e.periodo === p).map((e) => (
                  <Link key={e.slug} href={hrefDe(e.slug)} aria-current={doAno(e) ? 'page' : undefined} scroll={false} prefetch={false} onClick={() => setAberto(false)} title={e.data}>
                    {e.ano === 1973 ? `1973 (${e.aba.slice(0, 3).toLowerCase()}.)` : e.ano}
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function PainelAR(p: {
  troca: { botao: (i: number, nome: string, partido: string) => React.ReactNode; seletor: React.ReactNode };
  titulo: string;
  trilha: { rotulo: string; href?: string; acao?: () => void }[];
  contexto: string | null;
  abas: { rotulo: string; href: string; atual: boolean }[];
  data: string;
  tipo: 'presidente' | 'segundo' | 'paso';
  nota?: string | null;
  agrupar: boolean;
  total: TotalAR | null;
  linhas: LinhaAR[];
  vitorias: Map<number, number> | null;
  unidade: [string, string];
  foco: number | null;
  focoSoVitorias: boolean;
  aoFocar: (i: number | null) => void;
  aoMudarFocoSoVitorias: (v: boolean) => void;
  erro: boolean;
  fonte: string;
  nacional: boolean;
  aoAbrirProvincia?: () => void;
  acoes: AcaoSelecao[];
  resumo: string | null;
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
  const positivos = t ? t.v.reduce((a, b) => a + b, 0) : 0;
  const emitidos = t ? positivos + t.blancos + t.nulos : 0;
  const nomeCargo = p.tipo === 'paso' ? 'PASO presidenciais (primárias abertas)' : p.tipo === 'segundo' ? 'Presidente, 2º turno (ballotage)' : 'Presidente';
  return (
    <aside ref={ref} className="painel" aria-label="Resultados" data-aberta={aberta} data-arrastando={arrastando}>
      <button
        className="puxador" aria-label={aberta ? 'Recolher resultados' : 'Expandir resultados'} aria-expanded={aberta}
        onPointerDown={aoApertar} onPointerMove={aoMover} onPointerUp={aoSoltar}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setAberta((a) => !a)}
      />
      <nav className="abas" aria-label="Eleição do ano">
        {p.abas.map((a) => (a.atual ? <a key={a.href} aria-current="page">{a.rotulo}</a> : <Link key={a.href} href={a.href} scroll={false}>{a.rotulo}</Link>))}
      </nav>
      <header className="painel-topo">
        {p.trilha.length ? (
          <nav className="trilha" aria-label="Voltar para">
            {p.trilha.map((x, i) => (
              <span key={x.rotulo + i}>
                {i > 0 ? ' / ' : null}
                {x.href ? <Link href={x.href} scroll={false}>{x.rotulo}</Link> : <button onClick={x.acao}>{x.rotulo}</button>}
              </span>
            ))}
          </nav>
        ) : null}
        <h1 className="titulo">{p.titulo}</h1>
        {p.contexto ? <p className="contexto">{p.contexto}</p> : null}
        {p.resumo ? <p className="contexto">{p.resumo}</p> : null}
        <AcoesSelecao acoes={p.acoes} />
        {p.aoAbrirProvincia ? (
          <button type="button" className="abrir-cidade" onClick={p.aoAbrirProvincia}>
            Abrir os departamentos da província<span>mapa por departamento</span>
          </button>
        ) : null}
        <p className="subtitulo">
          {nomeCargo}, {p.data}. Percentuais sobre os votos positivos (sem brancos e nulos), como na Argentina.
          {p.tipo === 'paso' ? (p.agrupar ? ' Cada agrupação soma as suas listas internas.' : ' Cada pré-candidato é uma lista interna da sua agrupação.') : ''}
        </p>
        {p.nota ? <p className="subtitulo aviso-estimativa">{p.nota}</p> : null}
      </header>

      {p.erro ? (
        <div className="aviso" role="alert"><p>Não foi possível carregar os resultados.</p><p>Verifique sua conexão e recarregue a página.</p></div>
      ) : null}

      {t && t.votantes ? (
        <dl className="indicadores">
          {t.censo ? <div><dt>Comparecimento</dt><dd className="num">{pct(Math.min(1, t.votantes / t.censo))}</dd></div> : null}
          {t.censo ? <div><dt>Abstenção</dt><dd className="num">{pct(Math.max(0, 1 - t.votantes / t.censo))}</dd></div> : null}
          {emitidos && t.blancos ? <div><dt>Brancos</dt><dd className="num">{pct(t.blancos / emitidos)}</dd></div> : null}
          {emitidos && t.nulos ? <div><dt>Nulos</dt><dd className="num">{pct(t.nulos / emitidos)}</dd></div> : null}
        </dl>
      ) : null}

      <p className="dica">
        {p.foco !== null
          ? p.focoSoVitorias
            ? 'Mapa mostrando só onde este candidato venceu, no degradê do % dele; onde outro venceu fica cinza. Clique de novo no nome para voltar.'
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
        {p.linhas.map((l) => {
          const cor = l.faixas['50'];
          const v = p.vitorias?.get(l.i);
          const nome = l.cand ? l.cand.n : 'Outros partidos';
          return (
            <li key={l.i}>
              <button className="linha" aria-pressed={p.foco === l.i} disabled={!l.cand} onClick={() => l.cand && p.aoFocar(l.i)}>
                <span className="avatar num" data-digitos={Math.min(5, iniciais(nome).length)} style={{ '--cor': cor, color: textoSobre(cor) } as React.CSSProperties}>
                  {l.cand ? iniciais(nome) : '…'}
                </span>
                <span className="linha-info">
                  <span className="linha-nome">{nome}</span>
                  {l.cand?.s ? <span className="linha-meta">{l.cand.s}</span> : null}
                  {!l.cand ? <span className="linha-meta">Partidos sem candidatura nacional própria nesta tabela</span> : null}
                  {v ? <span className="linha-meta linha-vitorias">Vencedor em {votos(v)} {v === 1 ? p.unidade[0] : p.unidade[1]}</span> : null}
                </span>
                <span className="linha-num">
                  <span className="num linha-pct">{pct(l.pct, 2)}</span>
                  <span className="num linha-votos">{votos(l.votos)} votos</span>
                </span>
                <span className="barra" aria-hidden><i style={{ background: cor, transform: `scaleX(${Math.min(1, l.pct)})` }} /></span>
              </button>
              {p.troca.botao(l.i, nome, (l.cand?.s ?? ''))}
            </li>
          );
        })}
      </ul>
      {p.troca.seletor}

      <footer className="rodape">
        <p>
          Fonte: <a href="https://azha2005.github.io/257arg/" target="_blank" rel="noreferrer">257arg</a>, de Juan Cruz Rodríguez Paolini
          (dados CC BY 4.0){p.fonte ? ` · ${p.fonte}` : ''}.
          {p.nacional ? ' Total nacional: tabela oficial dos candidatos; o resto, soma das províncias.' : ''}
          {' '}Os departamentos seguem a divisão da época; onde a divisão atual não bate, o mapa junta os departamentos de hoje.
        </p>
      </footer>
    </aside>
  );
}
