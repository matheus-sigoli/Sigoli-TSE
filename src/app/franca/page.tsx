import type { Metadata } from 'next';
import { Suspense } from 'react';
import ExploradorSimples from '@/components/ExploradorSimples';
import { PAIS_FRANCA } from '@/lib/franca';

export const metadata: Metadata = {
  title: 'França — eleição presidencial por departamento e comuna',
  description: 'Eleições presidenciais da França de 2002 a 2022 em mapas por departamento e por comuna.',
  alternates: { canonical: `/franca/${PAIS_FRANCA.padrao}` },
};

export default function Franca() {
  return (
    <Suspense>
      <ExploradorSimples pais="franca" eleicao={PAIS_FRANCA.padrao} />
    </Suspense>
  );
}
