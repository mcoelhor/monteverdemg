// Administrador aprova ou recusa um pedido "este negócio é meu".
// O dono já tem conta com e-mail confirmado: aprovar só liga a conta ao negócio. Sem senha passando por WhatsApp.
// Pedido antigo sem conta: manda um convite por e-mail para ele criar a senha.
// Um dono por vez: se o lugar já tem dono, a aprovação é recusada e o caso vira disputa (Trocar dono no painel).
import { createClient } from 'npm:@supabase/supabase-js@2.49.4'
import { decidir } from '../_shared/decidir.ts'

const SITES = ['https://monteverdemg.com.br', 'https://www.monteverdemg.com.br', 'http://localhost:5173', 'http://localhost:4173', 'http://127.0.0.1:4173']
const permitido = (o: string | null) => !!o && (SITES.includes(o) || /^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(o))
const cors = (origin: string | null) => ({
  'Access-Control-Allow-Origin': permitido(origin) ? origin! : SITES[0],
  'Access-Control-Allow-Headers': 'content-type, apikey, authorization, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Vary': 'Origin',
})
const json = (body: unknown, status: number, h: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers: { ...h, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  const origin = req.headers.get('origin')
  const h = cors(origin)
  if (req.method === 'OPTIONS') return new Response('ok', { headers: h })
  if (req.method !== 'POST') return json({ erro: 'metodo' }, 405, h)
  const auth = req.headers.get('authorization') || ''
  const url = Deno.env.get('SUPABASE_URL')!
  const comoUsuario = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } })
  const { data: admin } = await comoUsuario.rpc('sou_admin')
  if (!admin) return json({ erro: 'sem permissão' }, 403, h)
  const { data: quemAdmin } = await comoUsuario.auth.getUser()
  const adminId = quemAdmin?.user?.id || null

  let b: Record<string, unknown>
  try { b = await req.json() } catch { return json({ erro: 'json' }, 400, h) }
  const db = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  const res = await decidir(db, { id: String(b.id || ''), acao: String(b.acao || ''), adminId, observacao: String(b.observacao || ''), contato_conferido: String(b.contato_conferido || ''), evidencia: String(b.evidencia || '') })
  return json(res.body, res.status, h)
})
