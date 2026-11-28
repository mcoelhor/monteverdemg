// Lógica única de aprovar/recusar um pedido de dono. Usada pelo painel (aprovar-reivindicacao)
// e pelos botões do e-mail do admin (decidir-por-link).
import { layout, enviar, SITE, esc } from './email.ts'
// deno-lint-ignore no-explicit-any
type DB = any
type Res = { status: number; body: Record<string, unknown> }
const r = (body: Record<string, unknown>, status: number): Res => ({ status, body })

export async function decidir(db: DB, o: { id: string; acao: string; adminId: string | null; observacao?: string; contato_conferido?: string; evidencia?: string }): Promise<Res> {
  const { id, acao, adminId } = o
  const { data: p } = await db.from('reivindicacoes').select('*').eq('id', id).maybeSingle()
  if (!p) return r({ erro: 'pedido não encontrado' }, 404)

  // Só decide pedido que ainda está pendente (evita dupla decisão e corrida entre dois admins)
  if (p.status !== 'pendente') return r({ erro: 'Este pedido já foi decidido.' }, 409)

  const { data: negP } = await db.from('businesses').select('name').eq('id', p.business_id).maybeSingle()
  const nomeNeg = negP?.name || 'seu negócio'
  const primeiro = esc(String(p.nome_contato || '').split(' ')[0] || 'tudo bem')
  if (acao === 'recusar') {
    await db.from('reivindicacoes').update({ status: 'recusada', decidido_em: new Date().toISOString(), decidido_por: adminId, observacao: String(o.observacao || '').slice(0, 300) }).eq('id', id).eq('status', 'pendente')
    if (p.email) await enviar(String(p.email), `Sobre seu pedido do ${nomeNeg} · Monte Verde MG`, layout({
      previa: `Não conseguimos confirmar seu pedido para a página do ${nomeNeg}.`,
      titulo: 'Não conseguimos confirmar',
      paragrafos: [`Olá, ${primeiro}! Não conseguimos confirmar que você é responsável pelo <b style="color:#2b2f2a;">${esc(nomeNeg)}</b>, então o pedido não foi aprovado.`, 'Se for engano, responda este e-mail ou chame no WhatsApp do guia com o CNPJ do negócio que a gente resolve.'],
      botao: { texto: 'Falar com o guia', url: 'https://wa.me/5535998480456' },
    }))
    return r({ ok: true }, 200)
  }
  if (acao !== 'aprovar') return r({ erro: 'acao' }, 400)

  // Observação do admin é opcional (fica registrada no pedido)
  const contatoConferido = String(o.contato_conferido || '').trim().slice(0, 200) || 'Revisado no painel pelo admin'
  const evidencia = String(o.evidencia || '').trim().slice(0, 300)

  // Ninguém aprova o próprio pedido
  if (p.user_id && adminId && p.user_id === adminId) return r({ erro: 'Você não pode aprovar o seu próprio pedido.' }, 403)

  const email = String(p.email || '').toLowerCase()
  let userId: string | null = p.user_id || null
  let convite = false
  if (!userId) {
    const { data: lista } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 })
    userId = lista?.users?.find(x => (x.email || '').toLowerCase() === email)?.id || null
  }

  // Disputa: o lugar já tem outro dono
  const { data: atuais } = await db.from('business_owners').select('user_id, email').eq('business_id', p.business_id)
  const outro = (atuais || []).find(o => o.user_id !== userId)
  if (outro) {
    await db.from('reivindicacoes').update({ observacao: `Disputa: já tem dono (${outro.email || 'conta sem e-mail'})` }).eq('id', id)
    return r({ erro: `Este lugar já tem dono (${outro.email || 'outra conta'}). Confira os dois lados e, se for o caso, use "Trocar dono".`, disputa: true }, 409)
  }

  // Trava atômica: só um fluxo consegue tirar o pedido de "pendente"
  const { data: travado } = await db.from('reivindicacoes')
    .update({ status: 'verificada', decidido_em: new Date().toISOString(), decidido_por: adminId, metodo_verificacao: 'manual', contato_conferido: contatoConferido, evidencia: evidencia || null })
    .eq('id', id).eq('status', 'pendente').select('id').maybeSingle()
  if (!travado) return r({ erro: 'Este pedido já foi decidido.' }, 409)

  if (!userId) {
    const site = SITE
    const { data: conv, error } = await db.auth.admin.inviteUserByEmail(email, { redirectTo: `${site}/meu-negocio?nova=1`, data: { papel: 'dono' } })
    if (error || !conv?.user) return r({ erro: 'Não foi possível enviar o convite: ' + (error?.message || '') }, 500)
    userId = conv.user.id; convite = true
  }
  const agora = new Date().toISOString()
  const { error: e1 } = await db.from('business_owners').upsert({ business_id: p.business_id, user_id: userId, email, verificado_em: agora }, { onConflict: 'business_id,user_id' })
  if (e1) {
    // Falha ao ligar o dono: desfaz a aprovação para não deixar o pedido "verificado" sem dono.
    await db.from('reivindicacoes').update({ status: 'pendente', decidido_em: null, decidido_por: null, metodo_verificacao: null }).eq('id', id)
    return r({ erro: e1.message }, 409)
  }
  await db.from('businesses').update({ verified_at: agora }).eq('id', p.business_id)
  await db.from('reivindicacoes').update({ user_id: userId }).eq('id', id)
  if (!convite) await enviar(email, `Sua página do ${nomeNeg} está liberada · Monte Verde MG`, layout({
    previa: `Pronto! Você já pode editar a página do ${nomeNeg} no guia.`,
    titulo: 'Sua página está liberada',
    paragrafos: [`Olá, ${primeiro}! Confirmamos que você é responsável pelo <b style="color:#2b2f2a;">${esc(nomeNeg)}</b>.`, 'A partir de agora você pode colocar fotos, cardápio, horários e promoções. Tudo aparece na hora para quem procura onde ir em Monte Verde.'],
    botao: { texto: 'Editar minha página', url: `${SITE}/meu-negocio` },
    rodape: 'Dica: páginas com fotos e horário atualizado recebem muito mais cliques em "Como chegar" e WhatsApp.',
  }))
  return r({ ok: true, email, convite }, 200)
}
