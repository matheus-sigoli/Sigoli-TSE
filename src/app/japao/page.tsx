import type { Metadata } from 'next';
import { Suspense } from 'react';
import ExploradorSimples from '@/components/ExploradorSimples';
import { PAIS_JAPAO } from '@/lib/japao';

export const metadata: Metadata = {
  title: 'Japão — eleições nacionais por prefeitura e município',
  description: 'Câmara dos Representantes (2009–2026) e Câmara dos Conselheiros (2007–2025) do Japão em mapas por prefeitura e município.',
  alternates: { canonical: `/japao/${PAIS_JAPAO.padrao}` },
};

export default function Pjapao() {
  return (
    <Suspense>
      <ExploradorSimples pais="japao" eleicao={PAIS_JAPAO.padrao} />
    </Suspense>
  );
}
