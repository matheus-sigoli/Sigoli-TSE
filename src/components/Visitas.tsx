'use client';
/** Conta as visitas para o painel administrativo (ADR 0122): a cada página aberta, um aviso ao Worker do site, sem
 * cookie nem identificação do visitante (só a página e, do lado do Worker, o país). Não conta em localhost. */
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

export default function Visitas() {
  const p = usePathname();
  useEffect(() => {
    if (!p || /^(localhost|127\.)/.test(location.hostname)) return;
    try {
      const corpo = JSON.stringify({ p });
      if (!navigator.sendBeacon?.('/api/visita', new Blob([corpo], { type: 'application/json' })))
        fetch('/api/visita', { method: 'POST', body: corpo, keepalive: true, headers: { 'content-type': 'application/json' } }).catch(() => {});
    } catch {}
  }, [p]);
  return null;
}
