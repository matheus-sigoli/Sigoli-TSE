// ADR 0122 (desfeito): sem contador de visitas. O Worker só repassa para os arquivos estáticos (nem é chamado: os
// arquivos e a página 404 respondem antes). A classe Painel fica vazia porque a Cloudflare não deixou apagá-la.
import { DurableObject } from 'cloudflare:workers';
export class Painel extends DurableObject {}
export default { fetch: (req, env) => env.ASSETS.fetch(req) };
