'use client';
/**
 * Abas por país na página inicial (ADR 0031): Brasil | Espanha | Argentina | Estados Unidos | Portugal | México. Cada aba mostra as eleições daquele país.
 * O endereço #espanha (ou #brasil) abre a aba direto; trocar de aba atualiza o endereço sem rolar a página.
 */
import { useEffect, useState, type ReactNode } from 'react';

export default function AbasPaises({ abas }: { abas: { id: string; rotulo: string; bandeira: string; conteudo: ReactNode }[] }) {
  const [ativa, setAtiva] = useState(abas[0].id);
  useEffect(() => {
    const ler = () => { const h = location.hash.slice(1); if (abas.some((a) => a.id === h)) setAtiva(h); };
    ler();
    window.addEventListener('hashchange', ler);
    return () => window.removeEventListener('hashchange', ler);
  }, [abas]);
  return (
    <div className="paises">
      <div className="paises-abas" role="tablist" aria-label="País">
        {abas.map((a) => (
          <button
            key={a.id} id={`aba-${a.id}`} role="tab" type="button" aria-selected={ativa === a.id} aria-controls={a.id}
            tabIndex={ativa === a.id ? 0 : -1}
            onClick={() => { setAtiva(a.id); history.replaceState(null, '', `#${a.id}`); }}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
              const i = abas.findIndex((x) => x.id === ativa);
              const prox = abas[(i + (e.key === 'ArrowRight' ? 1 : abas.length - 1)) % abas.length];
              setAtiva(prox.id);
              document.getElementById(`aba-${prox.id}`)?.focus();
            }}
          >
            <span aria-hidden="true">{a.bandeira}</span> {a.rotulo}
          </button>
        ))}
      </div>
      {abas.map((a) => (
        <div key={a.id} id={a.id} role="tabpanel" aria-labelledby={`aba-${a.id}`} hidden={ativa !== a.id}>
          {a.conteudo}
        </div>
      ))}
    </div>
  );
}
