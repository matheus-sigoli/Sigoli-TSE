import type { Metadata } from 'next';
import { Suspense } from 'react';
import ExploradorSimples from '@/components/ExploradorSimples';
import { PAIS_RUSSIA } from '@/lib/russia';

export const metadata: Metadata = {
  title: 'Rússia — eleições por região, município e seção',
  description: 'Eleições presidenciais, da Duma e de governadores da Rússia, de 1996 a 2026, em mapas por região, distrito municipal e seção eleitoral.',
  alternates: { canonical: `/russia/${PAIS_RUSSIA.padrao}` },
};

export default function Prussia() {
  return (
    <Suspense>
      <ExploradorSimples pais="russia" eleicao={PAIS_RUSSIA.padrao} />
    </Suspense>
  );
}
