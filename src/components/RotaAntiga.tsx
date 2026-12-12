'use client';
/**
 * Endereços antigos com o recorte no caminho (/espanha/{eleição}/{região}, /argentina/{eleição}/{província}) viraram
 * parâmetro (?onde=, ?prov=), para o site caber no limite de 20 mil arquivos do Worker: a página 404 redireciona.
 */
import { useEffect } from 'react';

export default function RotaAntiga() {
  useEffect(() => {
    const m = location.pathname.match(/^\/(espanha|argentina)\/([^/]+)\/([^/]+)\/?$/);
    if (!m) return;
    const q = new URLSearchParams(location.search);
    q.set(m[1] === 'espanha' ? 'onde' : 'prov', decodeURIComponent(m[3]));
    location.replace(`/${m[1]}/${m[2]}?${q.toString()}`);
  }, []);
  return null;
}
