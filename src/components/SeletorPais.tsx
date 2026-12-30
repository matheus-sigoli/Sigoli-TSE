'use client';
/**
 * Troca de país dentro dos mapas: faixa de bandeiras que rola para o lado (no celular, arrastando).
 * O país atual fica marcado e é trazido para a vista ao abrir.
 */
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import Idioma from './Idioma';

export const PAISES = [
  { id: 'brasil', rotulo: 'Brasil', bandeira: '🇧🇷', href: '/2026/br/presidente?t=2' },
  { id: 'espanha', rotulo: 'Espanha', bandeira: '🇪🇸', href: '/espanha' },
  { id: 'argentina', rotulo: 'Argentina', bandeira: '🇦🇷', href: '/argentina' },
  { id: 'eua', rotulo: 'EUA', bandeira: '🇺🇸', href: '/eua' },
  { id: 'portugal', rotulo: 'Portugal', bandeira: '🇵🇹', href: '/portugal' },
  { id: 'mexico', rotulo: 'México', bandeira: '🇲🇽', href: '/mexico' },
  { id: 'chile', rotulo: 'Chile', bandeira: '🇨🇱', href: '/chile' },
  { id: 'peru', rotulo: 'Peru', bandeira: '🇵🇪', href: '/peru' },
  { id: 'uruguai', rotulo: 'Uruguai', bandeira: '🇺🇾', href: '/uruguai' },
  { id: 'franca', rotulo: 'França', bandeira: '🇫🇷', href: '/franca' },
  { id: 'colombia', rotulo: 'Colômbia', bandeira: '🇨🇴', href: '/colombia' },
  { id: 'bolivia', rotulo: 'Bolívia', bandeira: '🇧🇴', href: '/bolivia' },
  { id: 'paraguai', rotulo: 'Paraguai', bandeira: '🇵🇾', href: '/paraguai' },
  { id: 'costarica', rotulo: 'Costa Rica', bandeira: '🇨🇷', href: '/costarica' },
  { id: 'russia', rotulo: 'Rússia', bandeira: '🇷🇺', href: '/russia' },
  { id: 'alemanha', rotulo: 'Alemanha', bandeira: '🇩🇪', href: '/alemanha' },
  { id: 'japao', rotulo: 'Japão', bandeira: '🇯🇵', href: '/japao' },
  { id: 'israel', rotulo: 'Israel', bandeira: '🇮🇱', href: '/israel' },
  { id: 'reinounido', rotulo: 'Reino Unido', bandeira: '🇬🇧', href: '/reinounido' },
] as const;
export type IdPais = (typeof PAISES)[number]['id'];

export default function SeletorPais({ atual }: { atual: string }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>('[aria-current="page"]');
    const nav = ref.current;
    if (el && nav) nav.scrollLeft = el.offsetLeft - (nav.clientWidth - el.offsetWidth) / 2;
  }, []);
  return (
    <>
    <Idioma />
    <nav ref={ref} className="seletor-pais" aria-label="País">
      {PAISES.map((p) => (
        <Link key={p.id} href={p.href} prefetch={false} aria-current={p.id === atual ? 'page' : undefined}>
          <span aria-hidden="true">{p.bandeira}</span> {p.rotulo}
        </Link>
      ))}
    </nav>
    </>
  );
}
