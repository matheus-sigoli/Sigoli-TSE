'use client';
/**
 * Espanha, Congreso de los Diputados (ADR 0031): o mesmo mapa do Brasil (Mapa.tsx, cores e gaveta), com o painel das
 * cadeiras. Rotas: /espanha/{eleição}; na URL: ?onde={comunidade ou província}, ?nivel=provincias, ?mun=ids (seleção,
 * vírgula soma), ?foco=índice do partido e ?fv=1 (só onde venceu).
 */
import { liderDe } from '@/lib/lideres';
import GeradorSlide, { pastaLogo, type DadosSlide } from './GeradorSlide';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useCoresEscolhidas, useTrocaDeCor } from './SeletorCor';
import Mapa from './Mapa';
import SeletorPais from './SeletorPais';
import { AcoesSelecao, EscolhaUnidade, FerramentasFiltro, SeletorEstados, filtrarMalha, itensBusca, resumoSoma, useModoSoma, usePreferencias, useSo, type AcaoSelecao } from './Consulta';
import Carregando from './Carregando';
import { Alcas, useLarguras } from './Colunas';
import { textoSobre, TRACO_FINO } from '@/lib/cores';
import { useArquivo } from '@/lib/dados';
import { caixaGeo } from '@/lib/projecao';
import { pct, votos } from '@/lib/formato';
import {
  COMUNIDADES_SLUG, ELEICOES_ES, PROVINCIAS, slugComunidade, type OndeES, buscarArquivoES, buscarMalhaES, buscarMalhaSecoesES, buscarNomesES, buscarSecoesES, nomeSecaoES, corDaArea, coresES, eleicaoES,
  linhasES, lerOndeES, slugOndeES, nomeComunidade, nomeProvincia, provinciasDaComunidade, somar, totalMun, type LinhaES, type TotalES,
} from '@/lib/espanha';


const iniciaisES = (s: string) => {
  const t = s.replace(/[^\p{L}\p{N}+ ]/gu, ' ').trim();
  if (t.length <= 4) return t.toUpperCase();
  const p = t.split(/\s+/);
  return (p.length > 1 ? p.map((x) => x[0]).join('') : t).slice(0, 4).toUpperCase();
};

export default function ExploradorEspanha({ eleicao }: { eleicao: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const slugOnde = params.get('onde');
  const onde = useMemo<OndeES>(() => lerOndeES(slugOnde), [slugOnde]);
  const el = eleicaoES(eleicao)!;
  // seções censais: uma província por vez (resultado por mesa somado por seção; ADR 0042)
  // uma província abre direto por seção (quando a eleição tem); ?nivel=municipios volta aos municípios
  const nivelUrl = params.get('nivel');
  const nivel: 'municipios' | 'provincias' | 'secoes' = nivelUrl === 'provincias' || el.soProv ? 'provincias'
    : el.secoes && (nivelUrl === 'secoes' || (!nivelUrl && onde.tipo === 'prov')) ? 'secoes' : 'municipios';
  const secoes = nivel === 'secoes';
  const selecao = useMemo(() => (params.get('mun') ?? '').split(',').filter(Boolean), [params]);
  const focoParam = params.get('foco');
  const focoSoVitorias = params.get('fv') === '1';

  const atualizar = useCallback((mud: Record<string, string | null>) => {
    const q = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(mud)) { if (v === null || v === '') q.delete(k); else q.set(k, v); }
    const s = q.toString();
    router.replace(`${pathname}${s ? `?${s}` : ''}`, { scroll: false });
  }, [params, pathname, router]);
  const hrefOnde = useCallback((o: OndeES, extra = '') => {
    const q = new URLSearchParams();
    const so = slugOndeES(o);
    if (so) q.set('onde', so);
    if (nivel === 'provincias' && o.tipo !== 'prov') q.set('nivel', 'provincias');
    if (secoes && o.tipo !== 'prov') q.set('nivel', 'secoes');
    if (nivelUrl === 'municipios' && o.tipo === 'prov') q.set('nivel', 'municipios');
    const s = q.toString() + extra;
    return `/espanha/${eleicao}${s ? `?${s.replace(/^&/, '')}` : ''}`;
  }, [eleicao, nivel, secoes, nivelUrl]);

  // tema e daltônico (como no Brasil: escolhidos na página do Brasil e guardados no navegador)
  const pref = usePreferencias();
  const daltonico = pref.daltonico;
  const [modoSoma, alternarSoma] = useModoSoma();
  // ?so=ids: só os municípios/departamentos das províncias escolhidas
  const so = useSo(params);

  const arq = useArquivo(() => buscarArquivoES(eleicao), `es:${eleicao}`);
  const nomes = useArquivo(() => buscarNomesES(eleicao), `es-nomes:${eleicao}`);
  // Espanha inteira: malha de detalhe médio; comunidade ou província: a da comunidade, com detalhe fino
  const arqMalha = onde.tipo === 'es' ? 'espanha' : `cc/${onde.tipo === 'cc' ? onde.cod : PROVINCIAS[onde.cod][2]}`;
  const malhaES = useArquivo(() => buscarMalhaES(arqMalha), `es-malha:${arqMalha}`);
  // uma província: o arquivo dela; Espanha ou comunidade: o do país (detalhe menor), recortado na comunidade
  const provSec = !secoes ? '' : onde.tipo === 'prov' ? onde.cod : 'es';
  const secArq = useArquivo(provSec ? () => buscarSecoesES(eleicao, provSec) : null, `es-sec:${provSec ? `${eleicao}:${provSec}` : ''}`);
  const secMalha = useArquivo(provSec ? () => buscarMalhaSecoesES(el.secoes!, provSec) : null, `es-sec-malha:${provSec ? `${el.secoes}:${provSec}` : ''}`);
  const { larguras, mudar: mudarLargura } = useLarguras();

  const provsNoRecorte = useMemo(
    () => (onde.tipo === 'prov' ? [onde.cod] : onde.tipo === 'cc' ? provinciasDaComunidade(onde.cod) : Object.keys(PROVINCIAS)),
    [onde],
  );
  const naProv = useMemo(() => new Set(provsNoRecorte), [provsNoRecorte]);
  const n = arq.dados?.partidos.length ?? 0;
  const coresEsc = useCoresEscolhidas();
  const cores = useMemo(() => (arq.dados ? coresES(arq.dados, daltonico) : []), [arq.dados, daltonico, coresEsc.versao]); // eslint-disable-line react-hooks/exhaustive-deps
  const troca = useTrocaDeCor(cores, daltonico, coresEsc, { nome: 'Espanha', rotulos: arq.dados?.partidos.map((p) => p.s || p.n) ?? [] });
  const foco = focoParam !== null && Number(focoParam) < n ? Number(focoParam) : null;

  // malha da tela
  const malhaBase = useMemo(() => {
    if (secoes) {
      const c = secMalha.dados;
      if (!c) return null;
      if (onde.tipo !== 'cc') return { municipios: c.secoes, linhas: c.municipios, bbox: caixaGeo(c.secoes) };
      const sec = { type: 'FeatureCollection' as const, features: c.secoes.features.filter((f) => naProv.has(String(f.id).slice(0, 2))) };
      return { municipios: sec, linhas: { type: 'FeatureCollection' as const, features: [] }, bbox: caixaGeo(sec) };
    }
    const m = malhaES.dados;
    if (!m) return null;
    if (nivel === 'provincias') {
      const feats = m.provincias.features.filter((f) => naProv.has(String(f.id)));
      const fc = { type: 'FeatureCollection' as const, features: feats };
      const ccs = new Set(provsNoRecorte.map((p) => PROVINCIAS[p][2]));
      return { municipios: fc, linhas: { type: 'FeatureCollection' as const, features: m.comunidades.features.filter((f) => ccs.has(String(f.id))) }, bbox: onde.tipo === 'es' ? m.bbox : caixaGeo(fc) };
    }
    const feats = onde.tipo === 'es' ? m.municipios.features : m.municipios.features.filter((f) => naProv.has(String(f.id).slice(0, 2)));
    const fc = { type: 'FeatureCollection' as const, features: feats };
    return {
      municipios: fc,
      linhas: { type: 'FeatureCollection' as const, features: m.provincias.features.filter((f) => naProv.has(String(f.id))) },
      bbox: onde.tipo === 'es' ? m.bbox : caixaGeo(fc),
    };
  }, [malhaES.dados, secMalha.dados, secoes, nivel, naProv, onde, provsNoRecorte]);
  const malha = useMemo(() => (so ? filtrarMalha(malhaBase, so, secoes ? (f) => so.has(String(f.properties?.m)) || so.has(String(f.id).slice(0, 2)) : (f) => so.has(String(f.id).slice(0, 2)) || so.has(String(f.id)), secoes ? undefined : (f) => so.has(String(f.id))) : malhaBase), [malhaBase, so, secoes]);

  // total de cada área da tela (município ou província)
  const totalDe = useCallback((id: string): TotalES | null => {
    const a = arq.dados;
    if (!a) return null;
    if (nivel === 'provincias') return a.prov[id] ?? null;
    const lin = secoes ? secArq.dados?.uni[id] : a.mun[id];
    return lin ? totalMun(lin, a.partidos.length) : null;
  }, [arq.dados, nivel, secoes, secArq.dados]);

  const coresMapa = useMemo(() => {
    if (!malha || !arq.dados) return null;
    const m = new Map<string, string>();
    for (const f of malha.municipios.features) {
      const c = corDaArea(totalDe(String(f.id)), cores, foco, focoSoVitorias);
      if (c) m.set(String(f.id), c);
    }
    return m;
  }, [malha, arq.dados, totalDe, cores, foco, focoSoVitorias]);

  // vitórias de cada partido nas áreas da tela
  const vitorias = useMemo(() => {
    const r = new Map<number, number>();
    if (!malha || !arq.dados) return r;
    for (const f of malha.municipios.features) {
      const t = totalDe(String(f.id));
      if (!t) continue;
      let max = 0, iv = -1;
      t.v.forEach((x, i) => { if (x > max) { max = x; iv = i; } });
      if (iv >= 0) r.set(iv, (r.get(iv) ?? 0) + 1);
    }
    return r;
  }, [malha, arq.dados, totalDe]);

  // totais do painel: seleção (soma) ou o recorte inteiro
  const total = useMemo<TotalES | null>(() => {
    const a = arq.dados;
    if (!a) return null;
    if (selecao.length) return somar(selecao.map(totalDe).filter((t): t is TotalES => !!t), a.partidos.length, nivel === 'provincias');
    // várias províncias juntas: o total oficial de cada uma
    if (so && onde.tipo === 'es' && [...so].every((x) => x.length === 2)) return somar([...so].map((p) => a.prov[p]).filter(Boolean), a.partidos.length, true);
    if (so && malha) return somar(malha.municipios.features.map((f) => totalDe(String(f.id))).filter((t): t is TotalES => !!t), a.partidos.length, nivel === 'provincias');
    if (onde.tipo === 'es') return a.es;
    return somar(provsNoRecorte.map((p) => a.prov[p]).filter(Boolean), a.partidos.length, true);
  }, [arq.dados, selecao, totalDe, onde, provsNoRecorte, nivel, so, malha]);
  const linhas = useMemo(() => (arq.dados && total ? linhasES(arq.dados, cores, total) : []), [arq.dados, cores, total]);

  const nomeArea = useCallback((id: string) => (nivel === 'provincias' ? nomeProvincia(id) : secoes ? nomeSecaoES(id, nomes.dados?.[id.slice(0, 5)]) : nomes.dados?.[id] ?? id), [nivel, secoes, nomes.dados]);
  const titulo0 = selecao.length === 1 ? nomeArea(selecao[0])
    : selecao.length > 1 ? `${selecao.length} ${nivel === 'provincias' ? 'províncias' : secoes ? 'seções' : 'municípios'} somados`
      : onde.tipo === 'es' ? 'Espanha' : onde.tipo === 'cc' ? nomeComunidade(onde.cod) : nomeProvincia(onde.cod);
  const trilha: { rotulo: string; href?: string; acao?: () => void }[] = [];
  if (onde.tipo !== 'es') trilha.push({ rotulo: 'Espanha', href: hrefOnde({ tipo: 'es' }) });
  if (onde.tipo === 'prov' && slugComunidade(PROVINCIAS[onde.cod][2])) trilha.push({ rotulo: nomeComunidade(PROVINCIAS[onde.cod][2]), href: hrefOnde({ tipo: 'cc', cod: PROVINCIAS[onde.cod][2] }) });
  if (selecao.length) trilha.push({ rotulo: onde.tipo === 'es' ? 'Espanha' : onde.tipo === 'cc' ? nomeComunidade(onde.cod) : nomeProvincia(onde.cod), acao: () => atualizar({ mun: null }) });
  if (onde.tipo === 'es' && selecao.length) trilha.splice(0, trilha.length - 1);
  const contexto = selecao.length === 1 && nivel !== 'provincias' ? `${nomeProvincia(selecao[0].slice(0, 2))} · ${nomeComunidade(PROVINCIAS[selecao[0].slice(0, 2)]?.[2] ?? '')}` : null;
  const temCadeiras = !!total?.e;
  const cadeirasTotal = total?.e?.reduce((a, b) => a + b, 0) ?? 0;

  const aoSelecionar = useCallback((id: string | null, somarSel?: boolean) => {
    if (!id) return atualizar({ mun: null });
    if (somarSel || modoSoma) {
      const s = new Set(selecao);
      if (s.has(id)) s.delete(id); else s.add(id);
      return atualizar({ mun: [...s].join(',') || null });
    }
    atualizar({ mun: selecao.length === 1 && selecao[0] === id ? null : id });
  }, [selecao, atualizar, modoSoma]);
  const aoAbrir = useCallback((id: string) => {
    if (el.soProv || secoes) return;
    const prov = nivel === 'provincias' ? id : id.slice(0, 2);
    if (onde.tipo === 'prov' && onde.cod === prov) return;
    router.push(`/espanha/${eleicao}?onde=${PROVINCIAS[prov][1]}${nivel === 'municipios' ? `&mun=${id}` : ''}`, { scroll: false });
  }, [nivel, onde, router, eleicao, el.soProv, secoes]);
  const descrever = useCallback((id: string) => {
    const t = totalDe(id);
    const nome = nomeArea(id);
    if (!t || !arq.dados) return { titulo: nome, linha: secoes ? 'Sem resultado (seção sem mesa nesta eleição)' : nivel === 'municipios' ? 'Sem resultado (município criado depois desta eleição ou território compartilhado)' : 'Sem resultado' };
    const validos = t.v.reduce((a, b) => a + b, 0) + t.blancos;
    let iv = 0;
    t.v.forEach((x, i) => { if (x > t.v[iv]) iv = i; });
    const parte = foco !== null ? `${arq.dados.partidos[foco].s}: ${pct((t.v[foco] ?? 0) / (validos || 1), 1)}` : `${arq.dados.partidos[iv].s} ${pct(t.v[iv] / (validos || 1), 1)}`;
    const cad = t.e && foco === null ? ` · ${t.e.reduce((a, b) => a + b, 0)} cadeiras` : '';
    return { titulo: nivel === 'municipios' && onde.tipo === 'es' ? `${nome} (${nomeProvincia(id.slice(0, 2))})` : nome, linha: `${parte}${cad}` };
  }, [totalDe, nomeArea, arq.dados, foco, nivel, onde]);

  const carregando = arq.carregando || malhaES.carregando || secArq.carregando || secMalha.carregando || !malha;
  const erro = arq.erro || malhaES.erro || secArq.erro || secMalha.erro;
  const idOnde = useId();

  // consulta (como no Brasil): soma, províncias escolhidas vistas por municípios, busca
  const nomeDeSo = (id: string) => (id.length === 2 ? nomeProvincia(id) : nomes.dados?.[id] ?? id);
  const titulo = !selecao.length && so ? (so.size === 1 ? nomeDeSo([...so][0]) : `${so.size} áreas escolhidas`) : titulo0;
  const resumo = selecao.length > 1 ? resumoSoma(selecao.map(nomeArea), modoSoma) : !selecao.length && so && so.size > 1 ? [...so].map(nomeDeSo).join(' + ') : null;
  const acoes: AcaoSelecao[] = [];
  if (selecao.length && nivel === 'provincias') acoes.push({
    rotulo: selecao.length === 1 ? 'Ver esta província por municípios' : `Ver estas ${selecao.length} províncias por municípios`,
    detalhe: 'só os de dentro no mapa, somados no painel',
    acao: () => atualizar({ so: selecao.join(','), mun: null, nivel: null }),
  });
  if (so) acoes.push({ rotulo: 'Mostrar todos os municípios', detalhe: `agora: só dentro de ${so.size === 1 ? nomeDeSo([...so][0]) : `${so.size} áreas`}`, acao: () => atualizar({ so: null, mun: null }) });
  // consulta em todo o país: as áreas do mapa e qualquer província ou município (abre a província com ele marcado)
  const naTela = useMemo(() => new Set(malha?.municipios.features.map((f) => String(f.id)) ?? []), [malha]);
  const itens = useMemo(() => {
    if (!malha) return null;
    const lista: [string, string, string][] = malha.municipios.features.map((f) => {
      const id = String(f.id);
      return [id, nomeArea(id), nivel === 'provincias' ? 'Espanha' : `${secoes ? 'Seção · ' : ''}${nomeProvincia(id.slice(0, 2))}`];
    });
    for (const p of Object.keys(PROVINCIAS)) if (!naTela.has(p)) lista.push([p, nomeProvincia(p), 'Província']);
    for (const [id, nome] of Object.entries(nomes.dados ?? {})) if (!naTela.has(id) && PROVINCIAS[id.slice(0, 2)]) lista.push([id, nome, `Município · ${nomeProvincia(id.slice(0, 2))}`]);
    return itensBusca(lista);
  }, [malha, naTela, nomeArea, nivel, secoes, nomes.dados]);
  const consultar = useCallback((id: string) => {
    if (naTela.has(id)) return aoSelecionar(id);
    const prov = id.slice(0, 2);
    if (!PROVINCIAS[prov]) return;
    router.push(`/espanha/${eleicao}?onde=${PROVINCIAS[prov][1]}${id.length > 2 ? `&nivel=municipios&mun=${id}` : ''}`, { scroll: false });
  }, [naTela, aoSelecionar, router, eleicao]);

  // slide 1920 × 1080 (ADR 0067)
  const [slide, setSlide] = useState<{ dados: DadosSlide; mapa: { svg: string; w: number; h: number } | null } | null>(null);
  const dadosSlide = (): DadosSlide => {
    return { ano: el.data.slice(-4), turno: '', pais: 'es', local: titulo, tipo: 'Elecciones generales — Congreso', arquivo: `sigoli-espanha-${eleicao}`,
      legislativo: linhas.some((l) => (l.cadeiras ?? 0) > 0), data: el.data,
      cands: linhas.filter((l) => l.votos > 0).sort((x, y) => y.votos - x.votos).map((l) => ({ ...((ld) => (ld ? { nome: ld, vice: l.partido.n } : { nome: l.partido.n }))(liderDe('es', eleicao, l.partido.k)), partido: l.partido.s || l.partido.n, logo: pastaLogo(l.partido.k || l.partido.s), pct: l.pct, votos: l.votos, cor: l.faixas['50'], ...(l.cadeiras ? { cadeiras: l.cadeiras } : {}) })) };
  };
  return (
    <div className="app" style={{ '--col-esq': `${larguras.esq}px`, '--col-dir': `${larguras.dir}px` } as React.CSSProperties}>
      <Alcas larguras={larguras} mudar={mudarLargura} />
      <aside className="filtros" aria-label="Filtros">
        <div className="bloco-marca">
          <Link href="/#espanha" className="marca" aria-label="Sigoli.TSE, página inicial">
            <b>Sigoli</b><span>.TSE</span>
          </Link>
          <p className="marca-sub">Espanha · Congreso de los Diputados, município por município</p>
        </div>
        <SeletorPais atual="espanha" />
        <div className="campo campo-ano">
          <span className="campo-rotulo">Eleição</span>
          <SeletorEleicaoES atual={eleicao} hrefDe={(s) => { const q = new URLSearchParams(); const sl = slugOndeES(onde); if (sl) q.set('onde', sl); if (nivel === 'provincias') q.set('nivel', 'provincias'); if (nivelUrl === 'municipios') q.set('nivel', 'municipios'); if (secoes && eleicaoES(s)?.secoes) { q.set('nivel', 'secoes'); if (so) q.set('so', [...so].join(',')); } const t = q.toString(); return `/espanha/${s}${t ? `?${t}` : ''}`; }} />
        </div>
        <div className="campo campo-onde">
          <label htmlFor={idOnde}>Onde</label>
          <select
            id={idOnde} className="select"
            value={onde.tipo === 'es' ? 'es' : `${onde.tipo}:${onde.cod}`}
            onChange={(e) => {
              const v = e.target.value;
              const o: OndeES = v === 'es' ? { tipo: 'es' } : v.startsWith('cc:') ? { tipo: 'cc', cod: v.slice(3) } : { tipo: 'prov', cod: v.slice(5) };
              router.push(hrefOnde(o), { scroll: false });
            }}
          >
            <option value="es">Espanha</option>
            <optgroup label="Comunidades autônomas">
              {Object.entries(COMUNIDADES_SLUG).sort((a, b) => nomeComunidade(a[1]).localeCompare(nomeComunidade(b[1]), 'es')).map(([, cc]) => (
                <option key={cc} value={`cc:${cc}`}>{nomeComunidade(cc)}</option>
              ))}
            </optgroup>
            <optgroup label="Províncias">
              {Object.entries(PROVINCIAS).sort((a, b) => a[1][0].localeCompare(b[1][0], 'es')).map(([cod, p]) => (
                <option key={cod} value={`prov:${cod}`}>{p[0]}</option>
              ))}
            </optgroup>
          </select>
          {onde.tipo !== 'es' && nomes.dados ? (
            <EscolhaUnidade rotulo="Município" todos="Todos os municípios"
              itens={Object.entries(nomes.dados).filter(([id]) => id.length === 5 && (onde.tipo === 'prov' ? id.startsWith(onde.cod) : PROVINCIAS[id.slice(0, 2)]?.[2] === onde.cod))}
              valor={so && so.size === 1 && [...so][0].length === 5 ? [...so][0] : ''}
              aoEscolher={(id) => atualizar({ so: id, sel: null, mun: null, nivel: el.secoes && onde.tipo === 'prov' ? (id ? 'secoes' : nivel === 'secoes' ? 'secoes' : null) : 'municipios' })} />
          ) : null}
          {onde.tipo === 'es' && !el.soProv ? (
            <SeletorEstados rotulo="Várias províncias juntas" nivelFino={el.secoes ? 'seção censal' : 'município'}
              itens={Object.entries(PROVINCIAS).map(([k, v]) => [k, v[0]] as [string, string])}
              valor={so && [...so].every((x) => x.length === 2) ? so : null}
              aoAplicar={(ids) => atualizar({ so: ids ? ids.join(',') : null, sel: null, mun: null, nivel: ids ? (el.secoes ? 'secoes' : null) : null })} />
          ) : null}
        </div>
        <div className="campo campo-nivel">
          <span className="campo-rotulo">Ver por</span>
          <div className="segmentado nivel" role="group" aria-label="Ver por">
            <button aria-pressed={nivel === 'municipios'} disabled={el.soProv} title={el.soProv ? 'Nesta eleição só há o resultado por província' : undefined} onClick={() => atualizar({ nivel: onde.tipo === 'prov' && el.secoes ? 'municipios' : null, mun: null })}>Municípios</button>
            <button aria-pressed={nivel === 'provincias'} disabled={onde.tipo === 'prov'} onClick={() => atualizar({ nivel: 'provincias', mun: null })}>Províncias</button>
            {el.secoes ? (
              <button aria-pressed={secoes} title="Seções censais: o resultado de cada mesa somado na menor divisão do INE"
                onClick={() => atualizar({ nivel: 'secoes', mun: null })}>Seções censais</button>
            ) : null}
          </div>
          <p className="marca-sub dica-nivel" style={{ marginTop: 6 }}>
            {secoes
              ? 'Por seção censal: o resultado oficial de cada mesa somado na seção (a menor divisão do INE). Escolha um município em "Onde" para ver só as seções dele; shift + clique soma várias.'
              : nivel === 'provincias'
              ? 'Cada província é uma circunscrição: as cadeiras do Congreso são divididas dentro dela (método D’Hondt). Dois cliques abrem os municípios dela.'
              : 'Clique num município para ver o resultado dele; shift + clique soma vários. Dois cliques abrem a província.'}
          </p>
        </div>
        {arq.dados && foco === null ? (
          <div className="campo legenda-bloco">
            <span className="campo-rotulo">Vencedor {nivel === 'provincias' ? 'na província' : secoes ? 'na seção' : 'no município'}</span>
            <div className="legenda">
              {linhas.filter((l) => vitorias.get(l.i)).sort((a, b) => (vitorias.get(b.i) ?? 0) - (vitorias.get(a.i) ?? 0)).slice(0, 10).map((l) => (
                <div key={l.i} className="legenda-item"><i style={{ background: l.faixas['50'] }} /><span>{l.partido.s}</span></div>
              ))}
            </div>
            <p className="marca-sub" style={{ marginTop: 8 }}>Tom mais escuro: vitória com mais votos (de 10% em 10%).</p>
          </div>
        ) : null}
        <FerramentasFiltro
          modoSoma={modoSoma} aoAlternarSoma={alternarSoma} unidades={nivel === 'provincias' ? 'províncias' : secoes ? 'seções' : 'municípios'} preferencias={pref}
          busca={{ rotulo: 'Consultar', placeholder: secoes ? 'Seção, município, província…' : 'Município, província…', itens, vazio: 'Nada com esse nome', aoEscolher: consultar }}
        />
      </aside>

      <main className="mapa" aria-label={`Mapa do Congreso — ${titulo}`}>
        {malha ? (
          <Mapa
            chave={`es:${nivel}:${secoes ? el.secoes : ''}:${onde.tipo === 'es' ? 'es' : onde.cod}:${so ? [...so].join(',') : ''}`}
            malha={malha}
            cores={coresMapa}
            selecionado={selecao.length === 1 ? selecao[0] : null}
            selecionados={selecao.length > 1 ? selecao : undefined}
            destaque={null}
            mundo={false}
            aoSelecionar={aoSelecionar}
            aoAbrir={aoAbrir}
            descrever={descrever}
            nomeArquivo={`sigoli-espanha-${eleicao}-congreso${onde.tipo === 'es' ? '' : `-${onde.tipo === 'prov' ? PROVINCIAS[onde.cod][1] : slugComunidade(onde.cod)}`}${nivel === 'provincias' ? '-provincias' : secoes ? `-secoes${so && so.size === 1 ? `-${[...so][0]}` : ''}` : ''}`}
            aoSlide={total && linhas.length ? (m) => setSlide({ mapa: m, dados: dadosSlide() }) : undefined}
            tracoArea={secoes ? TRACO_FINO : undefined}
          />
        ) : null}
        {carregando && !erro ? <Carregando texto={`Carregando a eleição de ${el.data}…`} /> : null}
        <p className="creditos-mapa">
          {secoes ? `Seções censais: INE, seccionado de ${el.secoes}${Number(el.secoes) > el.ano ? ' (seções que mudaram até lá ficam sem desenho; os votos delas seguem nos totais)' : ''} · Resultados por mesa: Ministerio del Interior (infoelectoral)` : <>Malha: IGN (via geoBoundaries) · Resultados: {arq.dados?.fonte ?? 'Ministerio del Interior'}</>}
          {nivel === 'municipios' ? ' · Canárias deslocadas para perto da península' : ''}
        </p>
      </main>

      {slide ? <GeradorSlide dados={slide.dados} mapa={slide.mapa} aoFechar={() => setSlide(null)} /> : null}
      <PainelES
        troca={troca}
        titulo={titulo}
        trilha={trilha}
        contexto={contexto}
        data={el.data}
        provisorio={!!arq.dados?.provisorio} wiki={!!el.soProv}
        total={total}
        linhas={linhas}
        temCadeiras={temCadeiras}
        cadeirasTotal={cadeirasTotal}
        maioria={onde.tipo === 'es' && !selecao.length && !so ? 176 : null}
        vitorias={selecao.length ? null : vitorias}
        unidade={nivel === 'provincias' ? ['província', 'províncias'] : secoes ? ['seção', 'seções'] : ['município', 'municípios']}
        foco={foco}
        focoSoVitorias={focoSoVitorias}
        aoFocar={(i) => atualizar({ foco: i === null || i === foco ? null : String(i) })}
        aoMudarFocoSoVitorias={(v) => atualizar({ fv: v ? '1' : null })}
        erro={!!erro}
        mostrarInclui={onde.tipo === 'es' && !selecao.length && !so}
        aoAbrirProvincia={selecao.length === 1 && nivel === 'provincias' && onde.tipo !== 'prov' ? () => aoAbrir(selecao[0]) : undefined}
        acoes={acoes} resumo={resumo}
      />
    </div>
  );
}

function SeletorEleicaoES({ atual, hrefDe }: { atual: string; hrefDe: (s: string) => string }) {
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
  const el = eleicaoES(atual)!;
  const periodos = [...new Set(ELEICOES_ES.map((e) => e.periodo))];
  return (
    <div className="seletor-ano" ref={caixa}>
      <button type="button" className="seletor-ano-botao" aria-haspopup="true" aria-expanded={aberto} onClick={() => setAberto((v) => !v)}>
        <strong>{el.rotulo.replace(/ \(.*\)$/, '')}</strong>
        <span>{el.rotulo.includes('(') ? `${el.rotulo.match(/\((.*)\)/)![1]} · ` : ''}{el.periodo}</span>
        <i aria-hidden="true">▾</i>
      </button>
      {aberto ? (
        <div className="seletor-ano-painel" role="dialog" aria-label="Escolher a eleição">
          {periodos.map((p) => (
            <section key={p}>
              <h3>{p}</h3>
              <div className="seletor-ano-grade seletor-ano-grade-largo">
                {ELEICOES_ES.filter((e) => e.periodo === p).map((e) => (e.disponivel ? (
                  <Link key={e.slug} href={hrefDe(e.slug)} aria-current={e.slug === atual ? 'page' : undefined} scroll={false} prefetch={false} onClick={() => setAberto(false)} title={e.data}>
                    {e.rotulo}
                  </Link>
                ) : (
                  <span key={e.slug} className="seletor-ano-indisponivel" title="Em breve: os microdados oficiais desta eleição ainda não puderam ser baixados">{e.rotulo}</span>
                )))}
              </div>
            </section>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function PainelES(p: {
  troca: { botao: (i: number, nome: string, partido: string) => React.ReactNode; seletor: React.ReactNode };
  titulo: string;
  trilha: { rotulo: string; href?: string; acao?: () => void }[];
  contexto: string | null;
  data: string;
  provisorio: boolean;
  wiki?: boolean;
  total: TotalES | null;
  linhas: LinhaES[];
  temCadeiras: boolean;
  cadeirasTotal: number;
  maioria: number | null;
  vitorias: Map<number, number> | null;
  unidade: [string, string];
  foco: number | null;
  focoSoVitorias: boolean;
  aoFocar: (i: number | null) => void;
  aoMudarFocoSoVitorias: (v: boolean) => void;
  erro: boolean;
  /** "Inclui: PSC, PSdeG-PSOE…" só na Espanha inteira (num recorte, só uma delas concorre) */
  mostrarInclui: boolean;
  aoAbrirProvincia?: () => void;
  acoes: AcaoSelecao[];
  resumo: string | null;
}) {
  // gaveta (celular), como no painel do Brasil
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
  const validos = t ? t.v.reduce((a, b) => a + b, 0) + t.blancos : 0;
  return (
    <aside ref={ref} className="painel" aria-label="Resultados" data-aberta={aberta} data-arrastando={arrastando}>
      <button
        className="puxador" aria-label={aberta ? 'Recolher resultados' : 'Expandir resultados'} aria-expanded={aberta}
        onPointerDown={aoApertar} onPointerMove={aoMover} onPointerUp={aoSoltar}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setAberta((a) => !a)}
      />
      <nav className="abas" aria-label="Cargo">
        <a aria-current="page">Congreso</a>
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
            Abrir os municípios da província<span>mapa por município, com as cadeiras dela</span>
          </button>
        ) : null}
        <p className="subtitulo">
          Congreso de los Diputados, {p.data}.{' '}
          {p.wiki ? 'Tabelas da Wikipedia em espanhol (por província, só os partidos que elegeram deputados nela).' : p.provisorio ? 'Escrutínio provisório do Ministerio del Interior (o definitivo sai depois, pelas Juntas Electorales).' : 'Resultado definitivo do Ministerio del Interior.'}
          {' '}Percentuais sobre os votos válidos (candidaturas + brancos), como na Espanha.
        </p>
      </header>

      {p.erro ? (
        <div className="aviso" role="alert"><p>Não foi possível carregar os resultados.</p><p>Verifique sua conexão e recarregue a página.</p></div>
      ) : null}

      {t && t.votantes ? (
        <dl className="indicadores">
          {t.censo ? <div><dt>Comparecimento</dt><dd className="num">{pct(t.votantes / t.censo)}</dd></div> : null}
          {t.censo ? <div><dt>Abstenção</dt><dd className="num">{pct(1 - t.votantes / t.censo)}</dd></div> : null}
          <div><dt>Brancos</dt><dd className="num">{pct(t.blancos / (validos || 1))}</dd></div>
          <div><dt>Nulos</dt><dd className="num">{pct(t.nulos / t.votantes)}</dd></div>
        </dl>
      ) : null}

      {p.temCadeiras && p.cadeirasTotal ? (
        <div className="cadeiras-es">
          <p className="cadeiras-es-rotulo">
            <strong className="num">{p.cadeirasTotal}</strong> {p.cadeirasTotal === 1 ? 'cadeira' : 'cadeiras'}
            {p.maioria ? <span> · maioria absoluta: {p.maioria}</span> : null}
          </p>
          <div className="cadeiras-es-barra" role="img" aria-label={p.linhas.filter((l) => l.cadeiras).map((l) => `${l.partido.s}: ${l.cadeiras}`).join(', ')}>
            {p.linhas.filter((l) => l.cadeiras).map((l) => (
              <i key={l.i} title={`${l.partido.s}: ${l.cadeiras}`} style={{ flexGrow: l.cadeiras ?? 0, background: l.faixas['50'] }} />
            ))}
            {p.maioria ? <b style={{ left: `${(p.maioria / p.cadeirasTotal) * 100}%` }} aria-hidden /> : null}
          </div>
        </div>
      ) : null}

      <p className="dica">
        {p.foco !== null
          ? p.focoSoVitorias
            ? 'Mapa mostrando só onde este partido venceu, no degradê do % dele; onde outro venceu fica cinza. Clique de novo no nome para voltar.'
            : `Mapa mostrando o % deste partido em cada ${p.unidade[0]}. Clique de novo para voltar.`
          : 'Clique num partido para ver onde ele teve mais votos.'}
      </p>
      {p.foco !== null ? (
        <div className="segmentado modo-foco" role="group" aria-label="Como mostrar o partido no mapa" style={{ margin: '0 20px 10px' }}>
          <button type="button" aria-pressed={!p.focoSoVitorias} onClick={() => p.aoMudarFocoSoVitorias(false)}>Degradê do %</button>
          <button type="button" aria-pressed={p.focoSoVitorias} onClick={() => p.aoMudarFocoSoVitorias(true)}>Só onde venceu</button>
        </div>
      ) : null}

      <ul className="lista">
        {p.linhas.map((l) => {
          const cor = l.faixas['50'];
          const v = p.vitorias?.get(l.i);
          return (
            <li key={l.i}>
              <button className="linha" aria-pressed={p.foco === l.i} onClick={() => p.aoFocar(l.i)}>
                <span className="avatar num" data-digitos={Math.min(5, iniciaisES(l.partido.s).length)} style={{ '--cor': cor, color: textoSobre(cor) } as React.CSSProperties}>
                  {iniciaisES(l.partido.s)}
                </span>
                <span className="linha-info">
                  <span className="linha-nome">
                    {l.partido.s}
                    {l.cadeiras ? <span className="selo eleito">{l.cadeiras} {l.cadeiras === 1 ? 'cadeira' : 'cadeiras'}</span> : null}
                  </span>
                  <span className="linha-meta">{l.partido.n}</span>
                  {p.mostrarInclui && l.partido.inclui?.length ? <span className="linha-meta linha-col" title={l.partido.inclui.join(', ')}>Inclui: {l.partido.inclui.join(', ')}</span> : null}
                  {v ? <span className="linha-meta linha-vitorias">Vencedor em {votos(v)} {v === 1 ? p.unidade[0] : p.unidade[1]}</span> : null}
                </span>
                <span className="linha-num">
                  <span className="num linha-pct">{pct(l.pct, 2)}</span>
                  <span className="num linha-votos">{votos(l.votos)} votos</span>
                </span>
                <span className="barra" aria-hidden><i style={{ background: cor, transform: `scaleX(${Math.min(1, l.pct)})` }} /></span>
              </button>
              {p.troca.botao(l.i, (l.partido.s || l.partido.n), l.partido.n)}
            </li>
          );
        })}
      </ul>
      {p.troca.seletor}

      <footer className="rodape">
        <p>
          Fonte: Ministerio del Interior (España), <a href="https://infoelectoral.interior.gob.es" target="_blank" rel="noreferrer">infoelectoral</a>
          {p.provisorio ? <> e <a href="https://resultados.29neleccionesgenerales.com" target="_blank" rel="noreferrer">resultados do 29-N</a></> : null}.
          Malha municipal: IGN. Os partidos regionais aliados aparecem somados à família (ex.: PSC no PSOE).
        </p>
      </footer>
    </aside>
  );
}
