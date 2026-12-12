import type { Metadata } from 'next';
import { Suspense } from 'react';
import ExploradorEUA from '@/components/ExploradorEUA';
import { ANO_US_PADRAO } from '@/lib/eua';

export const metadata: Metadata = {
  title: 'Estados Unidos — eleição presidencial por estado, condado e distrito de votação',
  description: 'Eleições presidenciais dos Estados Unidos de 2008 a 2024 em mapas por estado, condado e distrito de votação.',
  alternates: { canonical: `/eua/${ANO_US_PADRAO}` },
};

export default function EUA() {
  return (
    <Suspense>
      <ExploradorEUA ano={ANO_US_PADRAO} />
    </Suspense>
  );
}
