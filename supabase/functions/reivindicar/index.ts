// "Este negócio é meu": pedido feito por uma conta com e-mail já confirmado.
// Registra o pedido e consulta o CNPJ na BrasilAPI. Libera na hora quando:
//  - o e-mail é do domínio do próprio negócio (ex.: @villadonna.com.br), ou
//  - o CNPJ informado está ativo e o nome confere com o negócio.
// Nos outros casos fica pendente para o admin aprovar com um clique. Tudo avisado por e-mail com a arte do guia.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4'
import { layout, enviar, ADMINS, SITE, esc } from '../_shared/email.ts'
import { linkDecisao } from '../_shared/link.ts'

const GRATIS = new Set(['gmail.com','googlemail.com','hotmail.com','hotmail.com.br','outlook.com','outlook.com.br','live.com','msn.com','yahoo.com','yahoo.com.br','icloud.com','me.com','uol.com.br','bol.com.br','terra.com.br','ig.com.br','globo.com','r7.com','proton.me','protonmail.com'])
function dominioDoNegocio(email: string, nome: string) {
  const dom = email.split('@')[1] || ''
  if (!dom || GRATIS.has(dom)) return false
  const rotulo = norm(dom.split('.')[0]).replace(/[^a-z0-9]/g, '')
  if (rotulo.length < 4) return false
  const junto = norm(nome).replace(/[^a-z0-9]/g, '')
  return junto.includes(rotulo) || tokens(nome).some(t => t.length >= 4 && rotulo.includes(t))
}

const SITES = ['https://monteverdemg.com.br', 'https://www.monteverdemg.com.br', 'http://localhost:5173', 'http://localhost:4173', 'http://127.0.0.1:4173']
const cors = (origin: string | null) => ({
  'Access-Control-Allow-Origin': origin && (SITES.includes(origin) || /^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origin)) ? origin : SITES[0],
  'Access-Control-Allow-Headers': 'content-type, apikey, authorization, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Vary': 'Origin',
})
const json = (body: unknown, status: number, h: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers: { ...h, 'Content-Type': 'application/json' } })
const limpa = (v: unknown, max = 120) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const PARA = new Set(['ltda', 'me', 'eireli', 'epp', 'sa', 's/a', 'restaurante', 'pousada', 'hotel', 'bar', 'cafe', 'comercio', 'servicos', 'monte', 'verde', 'camanducaia', 'de', 'do', 'da', 'dos', 'das', 'e', 'em', 'the'])
const tokens = (s: string) => norm(s).split(/[^a-z0-9]+/).filter(t => t.length >= 3 && !PARA.has(t))

function cnpjValido(c: string) {
  if (!/^\d{14}$/.test(c) || /^(\d)\1+$/.test(c)) return false
  const calc = (n: number) => { let s = 0, p = n - 7; for (let i = n; i >= 1; i--) { s += Number(c[n - i]) * p--; if (p < 2) p = 9 } const r = s % 11; return r < 2 ? 0 : 11 - r }
  return calc(12) === Number(c[12]) && calc(13) === Number(c[13])
}

Deno.serve(async (req) => {
  const h = cors(req.headers.get('origin'))
  if (req.method === 'OPTIONS') return new Response('ok', { headers: h })
  if (req.method !== 'POST') return json({ erro: 'metodo' }, 405, h)
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })

  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
  const { data: quem } = token ? await db.auth.getUser(token) : { data: { user: null } }
  const user = quem?.user
  if (!user?.email || !(user.email_confirmed_at || user.confirmed_at)) return json({ erro: 'Entre com seu e-mail primeiro.' }, 401, h)
  const email = user.email.toLowerCase()

  let b: Record<string, unknown>
  try { b = await req.json() } catch { return json({ erro: 'json' }, 400, h) }
  if (limpa(b.site_url)) return json({ ok: true }, 200, h)

  const businessId = limpa(b.business_id, 40)
  const nome = limpa(b.nome_contato)
  const whats = limpa(b.whatsapp, 30).replace(/\D/g, '')
  const cnpj = limpa(b.cnpj, 30).replace(/\D/g, '')
  if (!UUID.test(businessId)) return json({ erro: 'Escolha o negócio na lista.' }, 400, h)
  if (nome.length < 2) return json({ erro: 'Informe seu nome.' }, 400, h)
  if (whats.length < 10) return json({ erro: 'Informe o WhatsApp com DDD.' }, 400, h)
  if (cnpj && !cnpjValido(cnpj)) return json({ erro: 'CNPJ inválido. Confira os 14 números.' }, 400, h)

  const { data: neg } = await db.from('businesses').select('id, name, verified_at').eq('id', businessId).maybeSingle()
  if (!neg) return json({ erro: 'Negócio não encontrado.' }, 400, h)
  const { data: jaDono } = await db.from('business_owners').select('business_id').eq('business_id', businessId).eq('user_id', user.id).maybeSingle()
  if (jaDono) return json({ erro: 'Este negócio já está ligado à sua conta.' }, 409, h)

  const umaHora = new Date(Date.now() - 3600_000).toISOString()
  const { count } = await db.from('reivindicacoes').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gte('criado_em', umaHora)
  if ((count ?? 0) >= 5) return json({ erro: 'Muitos pedidos seguidos. Tente mais tarde.' }, 429, h)
  const { data: pendente } = await db.from('reivindicacoes').select('id, codigo').eq('business_id', businessId).eq('user_id', user.id).eq('status', 'pendente').maybeSingle()

  let cnpjNome = '', cnpjSituacao = '', cnpjMunicipio = '', confere: boolean | null = null
  if (cnpj) {
    try {
      const r = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, { signal: AbortSignal.timeout(6000) })
      if (r.ok) {
        const d = await r.json()
        cnpjNome = [d.nome_fantasia, d.razao_social].filter(Boolean).join(' / ').slice(0, 200)
        cnpjSituacao = String(d.descricao_situacao_cadastral || '').slice(0, 40)
        cnpjMunicipio = String(d.municipio || '').slice(0, 60)
        const alvo = new Set(tokens(neg.name))
        confere = tokens(cnpjNome).some(t => alvo.has(t))
      } else if (r.status === 404) { cnpjSituacao = 'não encontrado'; confere = false }
    } catch { /* fora do ar */ }
  }

  const codigo = pendente?.codigo || String(Math.floor(100000 + Math.random() * 900000))
  const dados = { nome_contato: nome, whatsapp: whats, email, user_id: user.id, cnpj: cnpj || null, cnpj_nome: cnpjNome || null, cnpj_situacao: cnpjSituacao || null, cnpj_municipio: cnpjMunicipio || null, cnpj_confere: confere }
  let pedidoId = pendente?.id as string | undefined
  if (pendente) await db.from('reivindicacoes').update(dados).eq('id', pendente.id)
  else {
    const { data: novo, error } = await db.from('reivindicacoes').insert({ ...dados, business_id: businessId, codigo }).select('id').single()
    if (error || !novo) return json({ erro: 'Não foi possível registrar.' }, 500, h)
    pedidoId = novo.id
  }

  // Decide se libera na hora
  const porDominio = dominioDoNegocio(email, neg.name)
  const porCnpj = confere === true && /ativa/i.test(cnpjSituacao)
  const { data: donos } = await db.from('business_owners').select('user_id').eq('business_id', businessId)
  const temOutroDono = (donos || []).some(o => o.user_id !== user.id)
  let liberado = false
  if ((porDominio || porCnpj) && !temOutroDono) {
    const agora = new Date().toISOString()
    const motivo = porDominio ? `e-mail do domínio do negócio (${email.split('@')[1]})` : `CNPJ ${cnpj} ativo e nome confere`
    const { data: travado } = await db.from('reivindicacoes')
      .update({ status: 'verificada', decidido_em: agora, metodo_verificacao: 'automatico', contato_conferido: motivo })
      .eq('id', pedidoId!).eq('status', 'pendente').select('id').maybeSingle()
    if (travado) {
      const { error: e1 } = await db.from('business_owners').upsert({ business_id: businessId, user_id: user.id, email, verificado_em: agora }, { onConflict: 'business_id,user_id' })
      if (e1) await db.from('reivindicacoes').update({ status: 'pendente', decidido_em: null, metodo_verificacao: null, contato_conferido: null }).eq('id', pedidoId!)
      else { await db.from('businesses').update({ verified_at: agora }).eq('id', businessId); liberado = true }
    }
  }

  const negocio = esc(neg.name)
  if (liberado) {
    await enviar(email, `Sua página do ${neg.name} está liberada · Monte Verde MG`, layout({
      previa: `Pronto! Você já pode editar a página do ${neg.name} no guia.`,
      titulo: 'Sua página está liberada',
      paragrafos: [`Olá, ${esc(nome.split(' ')[0])}! Confirmamos que você é responsável pelo <b style="color:#2b2f2a;">${negocio}</b>.`, 'A partir de agora você pode colocar fotos, cardápio, horários e promoções. Tudo aparece na hora para quem procura onde ir em Monte Verde.'],
      botao: { texto: 'Editar minha página', url: `${SITE}/meu-negocio` },
      rodape: 'Dica: páginas com fotos e horário atualizado recebem muito mais cliques em "Como chegar" e WhatsApp.',
    }))
  } else {
    await enviar(email, `Recebemos seu pedido do ${neg.name} · Monte Verde MG`, layout({
      previa: `Seu pedido para administrar a página do ${neg.name} está em análise.`,
      titulo: 'Recebemos seu pedido',
      paragrafos: [`Olá, ${esc(nome.split(' ')[0])}! Recebemos seu pedido para administrar a página do <b style="color:#2b2f2a;">${negocio}</b> no guia.`, 'Vamos conferir os dados e você recebe outro e-mail assim que a página for liberada, normalmente em até 1 dia útil.'],
      botao: { texto: 'Ver a página no guia', url: `${SITE}/meu-negocio` },
    }))
  }
  await enviar(ADMINS, `${liberado ? 'Liberado' : 'Para aprovar'}: ${neg.name} · pedido de dono`, layout({
    previa: `${nome} pediu a página do ${neg.name}.`,
    titulo: liberado ? 'Dono liberado automaticamente' : 'Pedido de dono para aprovar',
    paragrafos: [
      `<b style="color:#2b2f2a;">${negocio}</b><br>${esc(nome)} · ${esc(email)} · WhatsApp ${esc(whats)}`,
      cnpj ? `CNPJ ${esc(cnpj)}: ${esc(cnpjNome || 'sem retorno')} · ${esc(cnpjSituacao || '?')} · ${esc(cnpjMunicipio || '?')} · ${confere === true ? 'nome confere' : confere === false ? 'nome NÃO confere' : 'não conferido'}` : 'Sem CNPJ informado.',
      liberado ? `Liberado por: ${porDominio ? 'e-mail do domínio do negócio' : 'CNPJ ativo com nome que confere'}. Se algo estiver errado, dá para trocar o dono no painel.` : (temOutroDono ? 'Atenção: este lugar já tem outro dono. Confira os dois lados.' : 'Confira os dados e decida pelos botões abaixo.'),
    ],
    ...(liberado || !pedidoId
      ? { botao: { texto: 'Abrir o painel de donos', url: `${SITE}/bastidores-mv/donos` } }
      : { botao: { texto: 'Aprovar', url: await linkDecisao(SITE, pedidoId, 'aprovar') }, botao2: { texto: 'Recusar', url: await linkDecisao(SITE, pedidoId, 'recusar') }, rodape: 'Os botões abrem uma página para confirmar. Valem por 7 dias; depois disso, decida pelo painel.' }),
  }))

  return json({ ok: true, liberado, negocio: neg.name, cnpj: cnpj ? { nome: cnpjNome, situacao: cnpjSituacao, municipio: cnpjMunicipio, confere } : null }, 200, h)
})
