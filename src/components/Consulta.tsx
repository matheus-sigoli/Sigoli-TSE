'use client';
/**
 * Ferramentas de consulta dos mapas dos outros países, as mesmas do Brasil (Filtros.tsx e Painel.tsx):
 * "Somar vários" (cada toque põe ou tira da soma), busca por nome, "ver só os escolhidos" num nível mais fino
 * (?so=ids), tema claro e cores para daltonismo, autor e apoio.
 */
import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { Busca, type ItemBusca } from './Filtros';
import { BotaoApoie } from './Doacao';
import { semAcento } from '@/lib/formato';
import { caixaGeo } from '@/lib/projecao';

/** modo de soma para o toque (no computador, shift + clique já soma) */
export function useModoSoma(): [boolean, () => void] {
  const [modo, setModo] = useState(false);
  return [modo, useCallback(() => setModo((x) => !x), [])];
}

/** tema e daltonismo, como no mapa do Brasil (o script do <head> já aplicou no <html>) */
export function usePreferencias() {
  const [daltonico, setDaltonico] = useState(false);
  const [tema, setTema] = useState<'escuro' | 'claro'>('escuro');
  useEffect(() => {
    setDaltonico(document.documentElement.dataset.daltonico === '1');
    setTema(document.documentElement.dataset.theme === 'claro' ? 'claro' : 'escuro');
  }, []);
  const alternarTema = useCallback(() => {
    setTema((t) => {
      const novo = t === 'claro' ? 'escuro' : 'claro';
      document.documentElement.dataset.theme = novo;
      try { localStorage.setItem('sigoli:tema', novo); } catch {}
      return novo;
    });
  }, []);
  const alternarDaltonico = useCallback(() => {
    setDaltonico((d) => {
      const novo = !d;
      if (novo) document.documentElement.dataset.daltonico = '1';
      else delete document.documentElement.dataset.daltonico;
      try { localStorage.setItem('sigoli:daltonico', novo ? '1' : '0'); } catch {}
      return novo;
    });
  }, []);
  return { daltonico, tema, alternarTema, alternarDaltonico };
}

/** ?so=ids: só as áreas de dentro das escolhidas (pelo prefixo do código ou por uma função) */
export function useSo(params: URLSearchParams | { get(k: string): string | null }) {
  const bruto = params.get('so');
  return useMemo(() => (bruto ? new Set(bruto.split(',').filter(Boolean)) : null), [bruto]);
}

/** itens da busca a partir de pares [id, nome, detalhe] */
export const itensBusca = (lista: [string, string, string][]): ItemBusca[] =>
  lista.map(([id, nome, detalhe]) => ({ id, nome, detalhe, chave: semAcento(nome) }));

/** bloco do fim dos filtros: somar vários, busca, autor, apoio e preferências */
export function FerramentasFiltro(p: {
  modoSoma: boolean; aoAlternarSoma: () => void; unidades: string;
  busca?: { rotulo: string; placeholder: string; itens: ItemBusca[] | null; vazio: string; aoEscolher: (id: string) => void } | null;
  preferencias: ReturnType<typeof usePreferencias>;
}) {
  return (
    <>
      <label className="campo soma-varios">
        <input type="checkbox" checked={p.modoSoma} onChange={p.aoAlternarSoma} />
        <span>Somar vários <small>{p.unidades}: cada toque põe ou tira da soma (no computador, shift + clique)</small></span>
      </label>
      {p.busca ? <Busca rotulo={p.busca.rotulo} placeholder={p.busca.placeholder} itens={p.busca.itens} vazio={p.busca.vazio} aoEscolher={p.busca.aoEscolher} classe="busca-municipio" /> : null}
      <a className="autor-mini" href="/#t-autor">
        <img src="/autor-96.webp" alt="" width={32} height={32} />
        <span>por <strong>Matheus Sigoli</strong></span>
      </a>
      <BotaoApoie />
      <div className="preferencias">
        <div className="alternador">
          <span id="rot-tema-x">Tema claro</span>
          <button role="switch" aria-checked={p.preferencias.tema === 'claro'} aria-labelledby="rot-tema-x" onClick={p.preferencias.alternarTema} />
        </div>
        <div className="alternador">
          <span id="rot-dalt-x">Cores para daltonismo</span>
          <button role="switch" aria-checked={p.preferencias.daltonico} aria-labelledby="rot-dalt-x" onClick={p.preferencias.alternarDaltonico} />
        </div>
      </div>
    </>
  );
}

export interface AcaoSelecao { rotulo: string; detalhe?: string; acao: () => void }
/** atalhos da seleção no painel (mesmo visual do Brasil) */
export function AcoesSelecao({ acoes }: { acoes: AcaoSelecao[] }) {
  return (
    <>
      {acoes.map((a) => (
        <button key={a.rotulo} type="button" className="abrir-cidade" onClick={a.acao}>
          {a.rotulo}{a.detalhe ? <span>{a.detalhe}</span> : null}
        </button>
      ))}
    </>
  );
}

/** "A + B + C e mais N · toque para tirar ou pôr" */
export const resumoSoma = (nomes: string[], modoSoma: boolean) =>
  `${nomes.slice(0, 6).join(' + ')}${nomes.length > 6 ? ` e mais ${nomes.length - 6}` : ''} · ${modoSoma ? 'toque para tirar ou pôr' : 'shift + clique para tirar ou pôr'}`;

type FC = GeoJSON.FeatureCollection;
/** malha só com as áreas de dentro das escolhidas (?so=), enquadrada nelas */
export function filtrarMalha<M extends { municipios: FC; linhas: FC; bbox: [number, number, number, number] }>(
  m: M | null, so: Set<string> | null, dentro: (f: GeoJSON.Feature) => boolean, dentroLinha?: (f: GeoJSON.Feature) => boolean,
): M | null {
  if (!m || !so) return m;
  const areas = m.municipios.features.filter(dentro);
  if (!areas.length) return m;
  const fc = { type: 'FeatureCollection' as const, features: areas };
  return { ...m, municipios: fc, linhas: { type: 'FeatureCollection', features: dentroLinha ? m.linhas.features.filter(dentroLinha) : [] }, bbox: caixaGeo(fc) };
}
/** o código começa com algum dos escolhidos (regiões → comunas, estados → municípios…) */
export const porPrefixo = (so: Set<string> | null) => (id: string) => !so || [...so].some((s) => id.startsWith(s));

/** "Onde", segundo nível: escolher uma unidade só (condado, concelho, província, município) e ver só ela, já no nível
 * mais fino que houver dentro dela (como a cidade no Brasil) */
export function EscolhaUnidade(p: { rotulo: string; todos: string; itens: [string, string][]; valor: string; aoEscolher: (id: string | null) => void }) {
  const id = useId();
  return (
    <>
      <label htmlFor={id} className="campo-rotulo" style={{ marginTop: 8, display: 'block' }}>{p.rotulo}</label>
      <select id={id} className="select" value={p.valor} onChange={(e) => p.aoEscolher(e.target.value || null)}>
        <option value="">{p.todos}</option>
        {[...p.itens].sort((x, y) => x[1].localeCompare(y[1], 'pt')).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
      </select>
    </>
  );
}


export { default as SeletorEstados } from './SeletorEstados';
