import type { Metadata } from 'next';
import { Suspense } from 'react';
import ExploradorSimples from '@/components/ExploradorSimples';
import { PAIS_BOLIVIA } from '@/lib/bolivia';

export const metadata: Metadata = {
  title: 'Bolívia — eleição presidencial por departamento',
  description: 'Eleições presidenciais da Bolívia (2005 a 2025) em mapas por departamento.',
  alternates: { canonical: `/bolivia/${PAIS_BOLIVIA.padrao}` },
};

export default function Pbolivia() {
  return (
    <Suspense>
      <ExploradorSimples pais="bolivia" eleicao={PAIS_BOLIVIA.padrao} />
    </Suspense>
  );
}
