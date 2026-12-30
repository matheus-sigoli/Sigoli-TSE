import type { Metadata } from 'next';
import { Suspense } from 'react';
import ExploradorSimples from '@/components/ExploradorSimples';
import { PAIS_ISRAEL } from '@/lib/israel';

export const metadata: Metadata = {
  title: 'Israel — eleições para o Knesset por distrito e autoridade local',
  description: 'Knesset (2003–2022) de Israel em mapas por distrito e autoridade local.',
  alternates: { canonical: `/israel/${PAIS_ISRAEL.padrao}` },
};

export default function Pisrael() {
  return (
    <Suspense>
      <ExploradorSimples pais="israel" eleicao={PAIS_ISRAEL.padrao} />
    </Suspense>
  );
}
