import type { Metadata } from 'next';
import { Suspense } from 'react';
import ExploradorPortugal from '@/components/ExploradorPortugal';
import { ELEICAO_PT_PADRAO, eleicaoPT } from '@/lib/portugal';

export const metadata: Metadata = {
  title: 'Portugal — presidenciais e legislativas por círculo, concelho e freguesia',
  description: 'Eleições presidenciais (1976–2026) e legislativas (1975–2025) de Portugal em mapas por círculo, concelho e freguesia.',
  alternates: { canonical: `/portugal/${ELEICAO_PT_PADRAO}` },
};

export default function Portugal() {
  return (
    <Suspense>
      <ExploradorPortugal eleicao={eleicaoPT(ELEICAO_PT_PADRAO)!} />
    </Suspense>
  );
}
