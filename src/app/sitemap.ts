import type { MetadataRoute } from 'next';
import { SITE_URL, paginasEleicoes } from '@/lib/paginas';

export const dynamic = 'force-static';

/** sitemap.xml (ADR 0141): a página inicial, os países e todas as páginas de eleição do Brasil */
export default function sitemap(): MetadataRoute.Sitemap {
  const paises = ['argentina', 'espanha', 'eua', 'portugal', 'mexico', 'chile', 'peru', 'uruguai', 'franca', 'colombia', 'bolivia', 'paraguai', 'costarica', 'russia', 'alemanha', 'japao', 'israel', 'reinounido'];
  return [
    { url: `${SITE_URL}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE_URL}/simulador`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${SITE_URL}/colegio`, changeFrequency: 'yearly', priority: 0.4 },
    { url: `${SITE_URL}/diagrama`, changeFrequency: 'yearly', priority: 0.4 },
    ...paises.map((p) => ({ url: `${SITE_URL}/${p}`, changeFrequency: 'yearly' as const, priority: 0.6 })),
    ...paginasEleicoes().map((p) => ({ url: `${SITE_URL}/${p.ano}/${p.abr}/${p.cargo}`, changeFrequency: (Number(p.ano) >= 2026 ? 'weekly' : 'yearly') as 'weekly' | 'yearly', priority: p.abr === 'br' ? 0.8 : 0.6 })),
  ];
}
