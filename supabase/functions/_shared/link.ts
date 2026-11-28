// Link assinado para o admin decidir um pedido de dono direto do e-mail.
// Assinatura HMAC-SHA256 com a chave de serviço (nunca sai do servidor). Vale 7 dias.
const enc = new TextEncoder()
const chave = () => crypto.subtle.importKey('raw', enc.encode(Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')! + ':decidir-dono'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('')

export async function assinar(id: string, acao: string, exp: number) {
  return hex(await crypto.subtle.sign('HMAC', await chave(), enc.encode(`${id}.${acao}.${exp}`)))
}
export async function linkDecisao(site: string, id: string, acao: 'aprovar' | 'recusar') {
  const exp = Math.floor(Date.now() / 1000) + 7 * 24 * 3600
  return `${site}/decidir-dono?id=${id}&a=${acao}&e=${exp}&t=${await assinar(id, acao, exp)}`
}
export async function conferir(id: string, acao: string, exp: number, t: string) {
  if (!id || !t || !exp || exp < Date.now() / 1000) return false
  const certo = await assinar(id, acao, exp)
  if (certo.length !== t.length) return false
  let d = 0; for (let i = 0; i < certo.length; i++) d |= certo.charCodeAt(i) ^ t.charCodeAt(i)
  return d === 0
}
