// ADR 0122 (desfeito): sem contador de visitas. Só repassa para os arquivos estáticos (nem é chamado: os arquivos e a
// página 404 respondem antes). Sai no próximo deploy, junto com o "main" do wrangler.jsonc.
export default { fetch: (req, env) => env.ASSETS.fetch(req) };
