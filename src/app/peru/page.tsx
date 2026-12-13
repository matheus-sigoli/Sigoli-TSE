import type { Metadata } from 'next';
import { Suspense } from 'react';
import ExploradorSimples from '@/components/ExploradorSimples';
import { PAIS_PERU } from '@/lib/peru';

export const metadata: Metadata = {
  title: 'Peru — eleição presidencial por departamento, província e distrito',
  description: 'Eleições presidenciais do Peru de 1931 a 2026 em mapas por departamento e, desde 2021, por província e distrito.',
  alternates: { canonical: `/peru/${PAIS_PERU.padrao}` },
};

export default function Peru() {
  return (
    <Suspense>
      <ExploradorSimples pais="peru" eleicao={PAIS_PERU.padrao} />
    </Suspense>
  );
}
