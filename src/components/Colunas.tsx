'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Larguras das barras laterais no computador (≥ 1100 px): o usuário arrasta a divisa entre os filtros e o mapa e entre o
 * mapa e o painel. Fica salvo no navegador; duplo clique (ou Home) volta ao padrão; setas mudam de 16 em 16 px.
 * O mapa sempre fica com pelo menos MAPA_MIN de largura.
 */
const CHAVE = 'sigoli:colunas';
export const PADRAO = { esq: 288, dir: 400 };
const LIM = { esq: [250, 460], dir: [320, 720] } as const;
const MAPA_MIN = 360;
type Lado = 'esq' | 'dir';
export type Larguras = { esq: number; dir: number };

const limitar = (l: Larguras, lado: Lado, v: number): number => {
  const [min, max] = LIM[lado];
  const outro = lado === 'esq' ? l.dir : l.esq;
  const cabe = typeof window === 'undefined' ? max : window.innerWidth - outro - MAPA_MIN;
  return Math.round(Math.max(min, Math.min(max, cabe, v)));
};

export function useLarguras() {
  const [larguras, setLarguras] = useState<Larguras>(PADRAO);
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(CHAVE) || 'null') as Partial<Larguras> | null;
      if (s && typeof s.esq === 'number' && typeof s.dir === 'number') setLarguras({ esq: s.esq, dir: s.dir });
    } catch {}
  }, []);
  const mudar = useCallback((lado: Lado, v: number | null, salvar = true) => {
    setLarguras((l) => {
      const n = { ...l, [lado]: v === null ? PADRAO[lado] : limitar(l, lado, v) };
      if (salvar) try { localStorage.setItem(CHAVE, JSON.stringify(n)); } catch {}
      return n;
    });
  }, []);
  // janela menor: não deixa o mapa sumir
  useEffect(() => {
    const ajustar = () => setLarguras((l) => {
      const esq = limitar(l, 'esq', l.esq);
      const dir = limitar({ ...l, esq }, 'dir', l.dir);
      return esq === l.esq && dir === l.dir ? l : { esq, dir };
    });
    window.addEventListener('resize', ajustar);
    return () => window.removeEventListener('resize', ajustar);
  }, []);
  return { larguras, mudar };
}

export function Alcas({ larguras, mudar }: { larguras: Larguras; mudar: (lado: Lado, v: number | null, salvar?: boolean) => void }) {
  const arrasto = useRef<{ lado: Lado; x0: number; v0: number } | null>(null);
  const [ativa, setAtiva] = useState<Lado | null>(null);

  const apertar = (lado: Lado) => (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    arrasto.current = { lado, x0: e.clientX, v0: larguras[lado] };
    setAtiva(lado);
    document.documentElement.classList.add('arrastando-coluna');
  };
  const mover = (e: React.PointerEvent<HTMLDivElement>) => {
    const a = arrasto.current;
    if (!a) return;
    const dx = e.clientX - a.x0;
    mudar(a.lado, a.lado === 'esq' ? a.v0 + dx : a.v0 - dx, false);
  };
  const soltar = (e: React.PointerEvent<HTMLDivElement>) => {
    const a = arrasto.current;
    if (!a) return;
    arrasto.current = null;
    setAtiva(null);
    document.documentElement.classList.remove('arrastando-coluna');
    const dx = e.clientX - a.x0;
    mudar(a.lado, a.lado === 'esq' ? a.v0 + dx : a.v0 - dx, true);
  };
  const teclar = (lado: Lado) => (e: React.KeyboardEvent<HTMLDivElement>) => {
    const passo = e.shiftKey ? 64 : 16;
    const sinal = lado === 'esq' ? 1 : -1;
    if (e.key === 'ArrowRight') mudar(lado, larguras[lado] + passo * sinal);
    else if (e.key === 'ArrowLeft') mudar(lado, larguras[lado] - passo * sinal);
    else if (e.key === 'Home') mudar(lado, null);
    else return;
    e.preventDefault();
  };

  return (
    <>
      {(['esq', 'dir'] as const).map((lado) => (
        <div
          key={lado}
          className={`alca-coluna alca-${lado}`}
          data-ativa={ativa === lado || undefined}
          role="separator"
          aria-orientation="vertical"
          aria-label={lado === 'esq' ? 'Largura dos filtros (arraste; duplo clique volta ao padrão)' : 'Largura do painel de resultados (arraste; duplo clique volta ao padrão)'}
          aria-valuenow={larguras[lado]}
          aria-valuemin={LIM[lado][0]}
          aria-valuemax={LIM[lado][1]}
          tabIndex={0}
          title="Arraste para mudar a largura · duplo clique: padrão"
          onPointerDown={apertar(lado)}
          onPointerMove={mover}
          onPointerUp={soltar}
          onPointerCancel={soltar}
          onDoubleClick={() => mudar(lado, null)}
          onKeyDown={teclar(lado)}
        />
      ))}
    </>
  );
}
