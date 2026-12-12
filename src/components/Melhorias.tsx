'use client';
import { useId, useState } from 'react';
import { FORMULARIO_MELHORIAS, TIPOS_MELHORIA } from '@/lib/melhorias';

/**
 * Seção "Ajude a melhorar" da página inicial (não aparece nos mapas): tipo, nota de 1 a 5, mensagem e e-mail opcional,
 * enviados ao Google Forms (ADR 0029). O envio é sem resposta legível (no-cors): se a rede falhar, avisa; senão, agradece.
 */
export default function Melhorias() {
  const f = FORMULARIO_MELHORIAS;
  const idMsg = useId();
  const idEmail = useId();
  const [tipo, setTipo] = useState<string>(TIPOS_MELHORIA[0]);
  const [nota, setNota] = useState<number | null>(null);
  const [mensagem, setMensagem] = useState('');
  const [email, setEmail] = useState('');
  const [estado, setEstado] = useState<'pronto' | 'enviando' | 'enviado' | 'erro'>('pronto');
  if (!f) return null;

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mensagem.trim() || estado === 'enviando') return;
    setEstado('enviando');
    const corpo = new URLSearchParams();
    corpo.set(f.campos.tipo, tipo);
    if (nota) corpo.set(f.campos.nota, String(nota));
    corpo.set(f.campos.mensagem, mensagem.trim().slice(0, 4000));
    if (email.trim()) corpo.set(f.campos.email, email.trim().slice(0, 200));
    try {
      await fetch(`https://docs.google.com/forms/d/e/${f.id}/formResponse`, { method: 'POST', mode: 'no-cors', body: corpo });
      setEstado('enviado');
      setMensagem(''); setEmail(''); setNota(null);
    } catch {
      setEstado('erro');
    }
  };

  return (
    <section id="melhorias" className="melhorias" aria-labelledby="t-melhorias">
      <h2 id="t-melhorias">Ajude a melhorar o site</h2>
      <p className="intro">
        Achou um número errado, sentiu falta de algum ano ou função, ou algo não funcionou no seu celular? Conte aqui: cada
        mensagem é lida e entra na lista de melhorias.
      </p>
      {estado === 'enviado' ? (
        <div className="melhorias-ok" role="status">
          <strong>Obrigado! Sua mensagem foi enviada.</strong>
          <button type="button" className="link-secundario" onClick={() => setEstado('pronto')}>Enviar outra</button>
        </div>
      ) : (
        <form className="melhorias-form" onSubmit={enviar}>
          <fieldset>
            <legend>Sobre o quê?</legend>
            <div className="melhorias-opcoes">
              {TIPOS_MELHORIA.map((t) => (
                <label key={t} className="chip">
                  <input type="radio" name="tipo" value={t} checked={tipo === t} onChange={() => setTipo(t)} />
                  <span>{t}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Que nota você dá para o site? <span className="opcional">(opcional)</span></legend>
            <div className="melhorias-nota" role="radiogroup" aria-label="Nota de 1 a 5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={nota === n} aria-label={`Nota ${n}`} onClick={() => setNota(nota === n ? null : n)}>
                  {n}
                </button>
              ))}
              <span className="melhorias-nota-legenda" aria-hidden="true">1 = ruim · 5 = ótimo</span>
            </div>
          </fieldset>
          <label htmlFor={idMsg} className="melhorias-rotulo">Sua mensagem</label>
          <textarea id={idMsg} required rows={5} maxLength={4000} value={mensagem} onChange={(e) => setMensagem(e.target.value)}
            placeholder="Ex.: no mapa de 1998 em Minas, o município X está sem resultado." />
          <label htmlFor={idEmail} className="melhorias-rotulo">E-mail para resposta <span className="opcional">(opcional)</span></label>
          <input id={idEmail} type="email" maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@exemplo.com" autoComplete="email" />
          <div className="melhorias-acoes">
            <button type="submit" className="botao" disabled={!mensagem.trim() || estado === 'enviando'}>
              {estado === 'enviando' ? 'Enviando…' : 'Enviar'}
            </button>
            {estado === 'erro' ? <span role="alert" className="melhorias-erro">Não deu para enviar agora. Confira sua conexão e tente de novo.</span> : null}
          </div>
          <p className="melhorias-aviso">As respostas ficam num formulário do Google, vistas só pelo autor do site. O e-mail só é usado para responder você.</p>
        </form>
      )}
    </section>
  );
}
