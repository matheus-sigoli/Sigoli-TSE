'use client';
/**
 * Abas por país na página inicial (ADR 0031): Brasil | Espanha | Argentina | Estados Unidos | Portugal | México | Chile | Peru. Cada aba mostra as eleições daquele país.
 * O endereço #espanha (ou #brasil) abre a aba direto; trocar de aba atualiza o endereço sem rolar a página.
 * No celular a faixa de abas rola para o lado, e arrastar o conteúdo para o lado passa para o país vizinho.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';

export default function AbasPaises({ abas }: { abas: { id: string; rotulo: string; bandeira: string; conteudo: ReactNode }[] }) {
  const [ativa, setAtiva] = useState(abas[0].id);
  const faixa = useRef<HTMLDivElement>(null);
  const toque = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const ler = () => { const h = location.hash.slice(1); if (abas.some((a) => a.id === h)) setAtiva(h); };
    ler();
    window.addEventListener('hashchange', ler);
    return () => window.removeEventListener('hashchange', ler);
  }, [abas]);
  // aba ativa sempre à vista na faixa (sem rolar a página)
  useEffect(() => {
    const f = faixa.current;
    const b = document.getElementById(`aba-${ativa}`);
    if (f && b) f.scrollTo({ left: b.offsetLeft - (f.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
  }, [ativa]);
  const ir = (id: string) => { setAtiva(id); history.replaceState(null, '', `#${id}`); };
  const vizinha = (passo: number) => {
    const i = abas.findIndex((x) => x.id === ativa);
    return abas[(i + passo + abas.length) % abas.length];
  };
  return (
    <div className="paises">
      <div className="paises-abas" role="tablist" aria-label="País" ref={faixa}>
        {abas.map((a) => (
          <button
            key={a.id} id={`aba-${a.id}`} role="tab" type="button" aria-selected={ativa === a.id} aria-controls={a.id}
            tabIndex={ativa === a.id ? 0 : -1}
            onClick={() => ir(a.id)}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
              const prox = vizinha(e.key === 'ArrowRight' ? 1 : -1);
              ir(prox.id);
              document.getElementById(`aba-${prox.id}`)?.focus();
            }}
          >
            <span aria-hidden="true">{a.bandeira}</span> {a.rotulo}
          </button>
        ))}
      </div>
      <p className="paises-dica">Arraste para o lado para ver outros países.</p>
      {abas.map((a) => (
        <div
          key={a.id} id={a.id} role="tabpanel" aria-labelledby={`aba-${a.id}`} hidden={ativa !== a.id} className="paises-painel"
          onTouchStart={(e) => { toque.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
          onTouchEnd={(e) => {
            const t = toque.current;
            toque.current = null;
            if (!t) return;
            const dx = e.changedTouches[0].clientX - t.x, dy = e.changedTouches[0].clientY - t.y;
            if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
            ir(vizinha(dx < 0 ? 1 : -1).id);
          }}
        >
          {a.conteudo}
        </div>
      ))}
    </div>
  );
}
