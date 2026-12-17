import type { Metadata } from 'next';
import { Suspense } from 'react';
import ExploradorSimples from '@/components/ExploradorSimples';
import { PAIS_COSTARICA } from '@/lib/costarica';

export const metadata: Metadata = {
  title: 'Costa Rica — eleição presidencial por província',
  description: 'Eleições presidenciais da Costa Rica (1986 a 2018) em mapas por província.',
  alternates: { canonical: `/costarica/${PAIS_COSTARICA.padrao}` },
};

export default function Pcostarica() {
  return (
    <Suspense>
      <ExploradorSimples pais="costarica" eleicao={PAIS_COSTARICA.padrao} />
    </Suspense>
  );
}
