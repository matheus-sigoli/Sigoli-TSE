import type { Metadata } from 'next';
import ColegioEleitoral from '@/components/ColegioEleitoral';

export const metadata: Metadata = {
  title: 'Eleições indiretas no Brasil (1964–1985) — Colégio Eleitoral e biônicos',
  description: 'Presidente eleito pelo Congresso e pelo Colégio Eleitoral (1964, 1966, 1969, 1974, 1978 e 1985), com o hemiciclo dos votos, e os governadores e senadores biônicos.',
  alternates: { canonical: '/colegio' },
};

export default function PaginaColegio() {
  return <ColegioEleitoral />;
}
