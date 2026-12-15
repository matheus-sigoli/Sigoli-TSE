import type { Metadata } from 'next';
import { Suspense } from 'react';
import ExploradorSimples from '@/components/ExploradorSimples';
import { PAIS_URUGUAI } from '@/lib/uruguai';

export const metadata: Metadata = {
  title: 'Uruguai — eleição presidencial por departamento e série eleitoral',
  description: 'Eleições presidenciais do Uruguai de 1984 a 2024 em mapas por departamento e, desde 2014, por série eleitoral.',
  alternates: { canonical: `/uruguai/${PAIS_URUGUAI.padrao}` },
};

export default function Uruguai() {
  return (
    <Suspense>
      <ExploradorSimples pais="uruguai" eleicao={PAIS_URUGUAI.padrao} />
    </Suspense>
  );
}
