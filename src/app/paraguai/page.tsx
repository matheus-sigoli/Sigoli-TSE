import type { Metadata } from 'next';
import { Suspense } from 'react';
import ExploradorSimples from '@/components/ExploradorSimples';
import { PAIS_PARAGUAI } from '@/lib/paraguai';

export const metadata: Metadata = {
  title: 'Paraguai — eleição presidencial por departamento',
  description: 'Eleições presidenciais do Paraguai (2023) em mapas por departamento.',
  alternates: { canonical: `/paraguai/${PAIS_PARAGUAI.padrao}` },
};

export default function Pparaguai() {
  return (
    <Suspense>
      <ExploradorSimples pais="paraguai" eleicao={PAIS_PARAGUAI.padrao} />
    </Suspense>
  );
}
