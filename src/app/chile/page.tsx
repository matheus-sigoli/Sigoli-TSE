import type { Metadata } from 'next';
import { Suspense } from 'react';
import ExploradorSimples from '@/components/ExploradorSimples';
import { PAIS_CHILE } from '@/lib/chile';

export const metadata: Metadata = {
  title: 'Chile — eleição presidencial por região e comuna',
  description: 'Eleições presidenciais do Chile de 1938 a 2025: por província (1938–1970) e por região e comuna (1989–2025).',
  alternates: { canonical: `/chile/${PAIS_CHILE.padrao}` },
};

export default function Chile() {
  return (
    <Suspense>
      <ExploradorSimples pais="chile" eleicao={PAIS_CHILE.padrao} />
    </Suspense>
  );
}
