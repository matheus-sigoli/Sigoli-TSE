/**
 * Formulário de melhorias da página inicial (ADR 0029): as respostas vão para o Google Forms "Melhoria" do Matheus.
 * `id` é o código do formulário publicado (docs.google.com/forms/d/e/{id}/viewform) e `campos`, os `entry.NNN` de cada
 * pergunta (do "link pré-preenchido" do Forms). As quatro perguntas são obrigatórias no Forms: o site também exige.
 */
export const FORMULARIO_MELHORIAS: {
  id: string;
  campos: { tipo: string; nota: string; mensagem: string; nome: string };
} | null = {
  id: '1FAIpQLSdLaQ4EZ77VdPWm4-_UMaC5KyZ2kGrR7VTzKTgPpnczsnsbhA',
  campos: { tipo: 'entry.481556813', nota: 'entry.1189190608', mensagem: 'entry.166061802', nome: 'entry.831881837' },
};

/** As opções da pergunta "Tipo" no Forms, com exatamente estes textos (senão o Google recusa a resposta). */
export const TIPOS_MELHORIA = ['Sugestão de Melhoria', 'Erro nos Dados', 'Problemas no Site', 'Outro'] as const;
