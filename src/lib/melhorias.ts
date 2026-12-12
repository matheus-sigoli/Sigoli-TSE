/**
 * Formulário de melhorias da página inicial (ADR 0029): as respostas vão para um Google Forms do Matheus.
 * `id` é o código do formulário publicado (docs.google.com/forms/d/e/{id}/viewform) e `campos`, os `entry.NNN` de cada
 * pergunta (aparecem no "link pré-preenchido" do Forms). Sem formulário configurado, a seção não aparece.
 */
export const FORMULARIO_MELHORIAS: {
  id: string;
  campos: { tipo: string; nota: string; mensagem: string; email: string };
} | null = null;

/** As opções da pergunta "Tipo" no Forms têm de ter exatamente estes textos. */
export const TIPOS_MELHORIA = ['Sugestão de melhoria', 'Erro nos dados', 'Problema no site', 'Outro'] as const;
