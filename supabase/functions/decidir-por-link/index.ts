// Botões "Aprovar" / "Recusar" do e-mail que o admin recebe. A página /decidir-dono do site
// mostra o pedido (GET aqui) e só decide quando o admin clica em confirmar (POST aqui).
// Assim um antivírus de e-mail que "abre" os links não aprova nada sozinho.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4'
import { decidir } from '../_shared/decidir.ts'
import { conferir } from '../_shared/link.ts'

const SITES = ['https://monteverdemg.com.br', 'https://www.monteverdemg.com.br', 'http://localhost:5173', 'http://localhost:4173']
const permitido = (o: string | null) => !!o && (SITES.includes(o) || /^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(o))
const cors = (o: string | null) => ({ 'Access-Control-Allow-Origin': permitido(o) ? o! : SITES[1], 'Access-Control-Allow-Headers': 'content-type, apikey, authorization, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Vary': 'Origin' })
const json = (b: unknown, s: number, h: Record<string, string>) => new Response(JSON.stringify(b), { status: s, headers: { ...h, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  const h = cors(req.headers.get('origin'))
  if (req.method === 'OPTIONS') return new Response('ok', { headers: h })
  if (req.method !== 'POST') return json({ erro: 'metodo' }, 405, h)
  let b: Record<string, unknown>
  try { b = await req.json() } catch { return json({ erro: 'json' }, 400, h) }
  const id = String(b.id || ''), acao = String(b.a || ''), exp = Number(b.e || 0), t = String(b.t || '')
  if (!['aprovar', 'recusar'].includes(acao) || !(await conferir(id, acao, exp, t))) return json({ erro: 'Link inválido ou vencido. Decida pelo painel.' }, 403, h)
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })

  if (!b.confirmar) {
    const { data: p } = await db.from('reivindicacoes').select('status, nome_contato, email, cnpj, business_id').eq('id', id).maybeSingle()
    if (!p) return json({ erro: 'Pedido não encontrado.' }, 404, h)
    const { data: n } = await db.from('businesses').select('name').eq('id', p.business_id).maybeSingle()
    return json({ ok: true, status: p.status, negocio: n?.name || '', nome: p.nome_contato, email: p.email, cnpj: p.cnpj }, 200, h)
  }
  const res = await decidir(db, { id, acao, adminId: null, observacao: acao === 'recusar' ? 'Recusado pelo link do e-mail' : '', contato_conferido: 'Aprovado pelo link do e-mail do admin' })
  return json(res.body, res.status, h)
})
