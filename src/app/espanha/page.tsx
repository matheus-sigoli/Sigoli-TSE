import type { Metadata } from 'next';
import { Suspense } from 'react';
import ExploradorEspanha from '@/components/ExploradorEspanha';
import { ELEICAO_ES_PADRAO } from '@/lib/espanha';

export const metadata: Metadata = {
  title: 'Espanha — Congreso de los Diputados, município por município',
  description: 'Eleições gerais da Espanha de 1977 a 2026 para o Congreso de los Diputados, em mapas por município e província, com dados do Ministerio del Interior.',
  alternates: { canonical: `/espanha/${ELEICAO_ES_PADRAO}` },
};

export default function Espanha() {
  return (
    <Suspense>
      <ExploradorEspanha eleicao={ELEICAO_ES_PADRAO} onde={{ tipo: 'es' }} />
    </Suspense>
  );
}
