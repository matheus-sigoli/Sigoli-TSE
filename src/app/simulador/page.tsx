import type { Metadata } from 'next';
import Simulador from '@/components/Simulador';

export const metadata: Metadata = {
  title: 'Suposição eleitoral — monte cenários e acompanhe a apuração',
  description: 'No Brasil e em outros 14 países: parta de uma eleição real (e inclua políticos reais ou candidatos seus) ou crie candidatos do zero, com a geografia eleitoral de cada lugar (esquerda e direita), ajuste os votos por região, monte coligações e acompanhe a apuração área a área no mapa.',
  alternates: { canonical: '/simulador' },
};

export default function PaginaSimulador() {
  return <Simulador />;
}
