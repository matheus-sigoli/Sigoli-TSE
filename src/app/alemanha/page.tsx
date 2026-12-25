import type { Metadata } from 'next';
import { Suspense } from 'react';
import ExploradorSimples from '@/components/ExploradorSimples';
import { PAIS_ALEMANHA } from '@/lib/alemanha';

export const metadata: Metadata = {
  title: 'Alemanha — Bundestag por estado, distrito e município',
  description: 'Eleições do Bundestag (1949 a 2025, 2º voto) na Alemanha em mapas por estado, Kreis e município.',
  alternates: { canonical: `/alemanha/${PAIS_ALEMANHA.padrao}` },
};

export default function Palemanha() {
  return (
    <Suspense>
      <ExploradorSimples pais="alemanha" eleicao={PAIS_ALEMANHA.padrao} />
    </Suspense>
  );
}
