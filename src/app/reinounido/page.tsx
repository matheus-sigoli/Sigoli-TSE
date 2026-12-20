import type { Metadata } from 'next';
import { Suspense } from 'react';
import ExploradorSimples from '@/components/ExploradorSimples';
import { PAIS_REINOUNIDO } from '@/lib/reinounido';

export const metadata: Metadata = {
  title: 'Reino Unido — eleições gerais por circunscrição',
  description: 'Eleições gerais do Reino Unido (2010–2024) em mapas por circunscrição da Câmara dos Comuns.',
  alternates: { canonical: `/reinounido/${PAIS_REINOUNIDO.padrao}` },
};

export default function Preinounido() {
  return (
    <Suspense>
      <ExploradorSimples pais="reinounido" eleicao={PAIS_REINOUNIDO.padrao} />
    </Suspense>
  );
}
