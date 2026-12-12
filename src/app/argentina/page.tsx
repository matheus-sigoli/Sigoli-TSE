import type { Metadata } from 'next';
import { Suspense } from 'react';
import ExploradorArgentina from '@/components/ExploradorArgentina';
import { ELEICAO_AR_PADRAO } from '@/lib/argentina';

export const metadata: Metadata = {
  title: 'Argentina — eleições presidenciais, departamento por departamento',
  description: 'Eleições presidenciais da Argentina de 1922 a 2023 (1º turno, 2º turno e PASO) em mapas por departamento e província.',
  alternates: { canonical: `/argentina/${ELEICAO_AR_PADRAO}` },
};

export default function Argentina() {
  return (
    <Suspense>
      <ExploradorArgentina eleicao={ELEICAO_AR_PADRAO} onde={{ tipo: 'ar' }} />
    </Suspense>
  );
}
