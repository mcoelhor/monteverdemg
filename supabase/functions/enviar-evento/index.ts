// Quem tem conta no guia divulga um evento.
// Dono verificado de um lugar do guia: o evento entra no ar na hora.
// Outras contas: fica pendente e o admin aprova (e-mail com botões, ou painel /bastidores-mv/eventos).
import { createClient } from 'npm:@supabase/supabase-js@2.49.4'
import { layout, enviar, ADMINS, SITE, esc } from '../_shared/email.ts'

const SITES = ['https://monteverdemg.com.br', 'https://www.monteverdemg.com.br', 'http://localhost:5173', 'http://localhost:4173']
const permitido = (o: string | null) => !!o && (SITES.includes(o) || /^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(o))
const cors = (o: string | null) => ({ 'Access-Control-Allow-Origin': permitido(o) ? o! : SITES[1], 'Access-Control-Allow-Headers': 'content-type, apikey, authorization, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Vary': 'Origin' })
const json = (b: unknown, s: number, h: Record<string, string>) => new Response(JSON.stringify(b), { status: s, headers: { ...h, 'Content-Type': 'application/json' } })
const limpa = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const CATS = ['musica', 'gastronomia', 'festival', 'turismo', 'feiras', 'cultura']
const DATA = /^\d{4}-\d{2}-\d{2}$/
const fmt = (d: string) => d.split('-').reverse().join('/')

Deno.serve(async (req) => {
  const h = cors(req.headers.get('origin'))
  if (req.method === 'OPTIONS') return new Response('ok', { headers: h })
  if (req.method !== 'POST') return json({ erro: 'metodo' }, 405, h)
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })

  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
  const { data: quem } = token ? await db.auth.getUser(token) : { data: { user: null } }
  const user = quem?.user
  if (!user?.email || !(user.email_confirmed_at || user.confirmed_at)) return json({ erro: 'Entre com sua conta para divulgar um evento.' }, 401, h)

  let b: Record<string, unknown>
  try { b = await req.json() } catch { return json({ erro: 'json' }, 400, h) }

  // Admin aprova ou recusa um evento enviado (painel)
  if (b.acao === 'aprovar' || b.acao === 'recusar') {
    const { data: adm } = await db.from('admins').select('user_id').eq('user_id', user.id).maybeSingle()
    if (!adm) return json({ erro: 'sem permissão' }, 403, h)
    const id = limpa(b.id, 40)
    const aprovar = b.acao === 'aprovar'
    const { data: ev } = await db.from('events').update({ status: aprovar ? 'aprovado' : 'recusado', active: aprovar }).eq('id', id).eq('status', 'pendente').select('title, date_start, submitted_by').maybeSingle()
    if (!ev) return json({ erro: 'Evento não está mais pendente.' }, 409, h)
    if (ev.submitted_by) {
      const { data: autor } = await db.auth.admin.getUserById(ev.submitted_by)
      const email = autor?.user?.email
      if (email) await enviar(email, aprovar ? 'Seu evento está no guia · Monte Verde MG' : 'Sobre o evento que você enviou · Monte Verde MG', layout({
        previa: aprovar ? `${ev.title} entrou na agenda do guia.` : `Não publicamos ${ev.title}.`,
        titulo: aprovar ? 'Seu evento está no ar' : 'Não publicamos seu evento',
        paragrafos: aprovar
          ? [`<b style="color:#2b2f2a;">${esc(ev.title)}</b> (${fmt(ev.date_start)}) já aparece na agenda de Monte Verde. Obrigado por divulgar!`]
          : [`Conferimos <b style="color:#2b2f2a;">${esc(ev.title)}</b> e não conseguimos publicar agora (data, local ou informação incompleta).`, 'Se quiser, responda este e-mail com mais detalhes que a gente revê.'],
        botao: { texto: 'Ver a agenda', url: `${SITE}/eventos` },
      }))
    }
    return json({ ok: true }, 200, h)
  }

  if (limpa(b.site_url)) return json({ ok: true }, 200, h) // armadilha para robôs

  const ev = {
    title: limpa(b.title, 120),
    description: limpa(b.description, 600),
    category: CATS.includes(String(b.category)) ? String(b.category) : 'cultura',
    date_start: limpa(b.date_start, 10),
    date_end: limpa(b.date_end, 10) || null,
    time_start: limpa(b.time_start, 40),
    location: limpa(b.location, 160),
    link: limpa(b.link, 300),
    image_url: '',
    contato: limpa(b.contato, 120),
  }
  if (ev.title.length < 4) return json({ erro: 'Dê um nome ao evento.' }, 400, h)
  if (!DATA.test(ev.date_start)) return json({ erro: 'Informe a data do evento.' }, 400, h)
  const hoje = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10)
  if (ev.date_start < hoje) return json({ erro: 'A data já passou.' }, 400, h)
  if (ev.date_start > new Date(Date.now() + 400 * 86400_000).toISOString().slice(0, 10)) return json({ erro: 'Data muito distante. Divulgue mais perto do evento.' }, 400, h)
  if (ev.date_end && (!DATA.test(ev.date_end) || ev.date_end < ev.date_start)) return json({ erro: 'A data de fim precisa ser depois do início.' }, 400, h)
  if (ev.location.length < 3) return json({ erro: 'Informe o local.' }, 400, h)
  if (ev.link && !/^https:\/\//i.test(ev.link)) return json({ erro: 'O link precisa começar com https://' }, 400, h)

  // Limite: 5 envios por dia por conta
  const { count } = await db.from('events').select('id', { count: 'exact', head: true }).eq('submitted_by', user.id).gte('created_at', new Date(Date.now() - 86400_000).toISOString())
  if ((count ?? 0) >= 5) return json({ erro: 'Você já divulgou 5 eventos hoje. Tente amanhã.' }, 429, h)

  // Dono verificado de algum lugar? Publica na hora.
  const negocioPedido = limpa(b.business_id, 40)
  const { data: donos } = await db.from('business_owners').select('business_id, businesses(name)').eq('user_id', user.id)
  const meus = (donos || []) as { business_id: string; businesses: { name: string } | null }[]
  const ligado = meus.find(d => d.business_id === negocioPedido) || (meus.length === 1 ? meus[0] : undefined)
  const dono = meus.length > 0
  const status = dono ? 'aprovado' : 'pendente'

  const { data: novo, error } = await db.from('events').insert({ ...ev, status, active: dono, submitted_by: user.id, business_id: ligado?.business_id || null }).select('id').single()
  if (error || !novo) return json({ erro: 'Não foi possível salvar. Tente de novo.' }, 500, h)

  const nome = esc(String(user.user_metadata?.full_name || user.user_metadata?.name || user.email.split('@')[0]).split(' ')[0])
  const quando = `${fmt(ev.date_start)}${ev.date_end ? ' a ' + fmt(ev.date_end) : ''}${ev.time_start ? ' · ' + esc(ev.time_start) : ''}`
  await enviar(user.email, dono ? `Seu evento está no guia · Monte Verde MG` : `Recebemos seu evento · Monte Verde MG`, layout({
    previa: dono ? `${ev.title} já aparece na agenda do guia.` : `Vamos conferir ${ev.title} e avisar quando entrar na agenda.`,
    titulo: dono ? 'Seu evento está no ar' : 'Recebemos seu evento',
    paragrafos: [
      `Olá, ${nome}! ${dono ? 'O evento já aparece na agenda do guia:' : 'Vamos conferir os dados e você recebe outro e-mail quando ele entrar na agenda:'}`,
      `<b style="color:#2b2f2a;">${esc(ev.title)}</b><br>${quando}<br>${esc(ev.location)}`,
    ],
    botao: { texto: 'Ver a agenda', url: `${SITE}/eventos` },
  }))
  await enviar(ADMINS, `${dono ? 'Evento publicado' : 'Evento para aprovar'}: ${ev.title}`, layout({
    previa: `${user.email} divulgou ${ev.title}.`,
    titulo: dono ? 'Evento publicado por um dono' : 'Evento para aprovar',
    paragrafos: [
      `<b style="color:#2b2f2a;">${esc(ev.title)}</b><br>${quando}<br>${esc(ev.location)}`,
      `${esc(ev.description || 'Sem descrição.')}`,
      `Enviado por ${esc(user.email)}${ligado?.businesses?.name ? ` (dono de ${esc(ligado.businesses.name)})` : ''}${ev.contato ? ` · contato ${esc(ev.contato)}` : ''}${ev.link ? ` · <a href="${esc(ev.link)}" style="color:#587660;">link</a>` : ''}`,
    ],
    botao: { texto: dono ? 'Abrir eventos no painel' : 'Aprovar no painel', url: `${SITE}/bastidores-mv/eventos` },
  }))
  return json({ ok: true, publicado: dono }, 200, h)
})
