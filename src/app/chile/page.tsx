import type { Metadata } from 'next';
import { Suspense } from 'react';
import ExploradorSimples from '@/components/ExploradorSimples';
import { PAIS_CHILE } from '@/lib/chile';

export const metadata: Metadata = {
  title: 'Chile — eleição presidencial por região e comuna',
  description: 'Eleições presidenciais do Chile de 1989 a 2025 (1º e 2º turnos) em mapas por região e comuna.',
  alternates: { canonical: `/chile/${PAIS_CHILE.padrao}` },
};

export default function Chile() {
  return (
    <Suspense>
      <ExploradorSimples pais="chile" eleicao={PAIS_CHILE.padrao} />
    </Suspense>
  );
}
