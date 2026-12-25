import type { Metadata } from 'next';
import { Suspense } from 'react';
import ExploradorSimples from '@/components/ExploradorSimples';
import { PAIS_FRANCA } from '@/lib/franca';

export const metadata: Metadata = {
  title: 'França — eleição presidencial por departamento, comuna e bureau de vote',
  description: 'Eleições presidenciais (1965–2022) da França em mapas por departamento, comuna e bureau de vote.',
  alternates: { canonical: `/franca/${PAIS_FRANCA.padrao}` },
};

export default function Franca() {
  return (
    <Suspense>
      <ExploradorSimples pais="franca" eleicao={PAIS_FRANCA.padrao} />
    </Suspense>
  );
}
