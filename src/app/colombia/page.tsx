import type { Metadata } from 'next';
import { Suspense } from 'react';
import ExploradorSimples from '@/components/ExploradorSimples';
import { PAIS_COLOMBIA } from '@/lib/colombia';

export const metadata: Metadata = {
  title: 'Colômbia — eleição presidencial por departamento e município',
  description: 'Eleições presidenciais da Colômbia de 1958 a 2022 em mapas por departamento e por município.',
  alternates: { canonical: `/colombia/${PAIS_COLOMBIA.padrao}` },
};

export default function Colombia() {
  return (
    <Suspense>
      <ExploradorSimples pais="colombia" eleicao={PAIS_COLOMBIA.padrao} />
    </Suspense>
  );
}
