'use client';
/** Escolha do idioma do site: PT · EN · ES · FR (ADR 0053). */
import { useEffect, useState } from 'react';
import { EVENTO_IDIOMA, IDIOMAS, escolherIdioma, idiomaAtual, type Idioma as Id } from '@/lib/idioma';

export default function Idioma({ classe = '' }: { classe?: string }) {
  const [atual, setAtual] = useState<Id>('pt');
  useEffect(() => {
    setAtual(idiomaAtual());
    const f = (e: Event) => setAtual((e as CustomEvent<Id>).detail);
    window.addEventListener(EVENTO_IDIOMA, f);
    return () => window.removeEventListener(EVENTO_IDIOMA, f);
  }, []);
  return (
    <div className={`seletor-idioma ${classe}`} role="group" aria-label="Idioma · Language" translate="no">
      {IDIOMAS.map((i) => (
        <button key={i.id} type="button" lang={i.html} title={i.nome} aria-pressed={atual === i.id} onClick={() => escolherIdioma(i.id)}>
          {i.rotulo}
        </button>
      ))}
    </div>
  );
}
