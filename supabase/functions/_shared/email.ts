// E-mails do guia com a mesma arte dos e-mails de login (cabeçalho ilustrado, logo, botão verde).
// Envia pela API do Resend com o domínio verificado monteverdemg.com.br.
// Precisa do segredo RESEND_API_KEY nas Edge Functions. Sem ele, não envia e não quebra o fluxo.
const SITE = 'https://www.monteverdemg.com.br'
const CAB = SITE + '/email/cabecalho.jpg'
const LOGO = SITE + '/marca/logo-horizontal.png'
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))

export function layout(o: { previa: string; titulo: string; paragrafos: string[]; botao?: { texto: string; url: string }; botao2?: { texto: string; url: string }; rodape?: string }) {
  const p = o.paragrafos.map(t => `<p style="margin:0 0 14px 0;">${t}</p>`).join('')
  const pilula = (x: { texto: string; url: string }, fundo: string, cor: string) => `<td style="border-radius:999px;background:${fundo};"><a href="${x.url}" style="display:inline-block;padding:15px 30px;font-family:Arial,Helvetica,sans-serif;font-size:16px;font-weight:bold;color:${cor};text-decoration:none;border-radius:999px;">${esc(x.texto)}</a></td>`
  const b = o.botao ? `<tr><td align="left" style="padding:8px 32px 8px 32px;"><table role="presentation" cellpadding="0" cellspacing="0"><tr>${pilula(o.botao, '#587660', '#ffffff')}${o.botao2 ? '<td style="width:12px;"></td>' + pilula(o.botao2, '#efe9e1', '#2b2f2a') : ''}</tr></table></td></tr>` : ''
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(o.titulo)}</title></head>
<body style="margin:0;padding:0;background:#f8f6f1;"><div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(o.previa)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8f6f1;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e6ded6;border-radius:18px;overflow:hidden;">
<tr><td style="padding:0;"><img src="${CAB}" width="560" alt="Amanhecer na serra com araucárias, neblina e um chalé em Monte Verde" style="display:block;width:100%;height:auto;border:0;"></td></tr>
<tr><td style="padding:28px 32px 4px 32px;font-family:Georgia,'Times New Roman',serif;"><img src="${LOGO}" width="170" alt="Monte Verde MG" style="display:block;width:170px;height:auto;border:0;margin:0 0 18px 0;">
<h1 style="margin:0;font-size:27px;line-height:1.2;font-weight:600;color:#2b2f2a;">${esc(o.titulo)}</h1></td></tr>
<tr><td style="padding:14px 32px 4px 32px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#555b56;">${p}</td></tr>
${b}
<tr><td style="padding:18px 32px 24px 32px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;color:#7b817c;">${o.rodape || ''}</td></tr>
<tr><td style="padding:18px 32px;background:#f1efe8;border-top:1px solid #e6ded6;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#7b817c;">
<b style="color:#2b2f2a;">Monte Verde MG</b> · o guia da vila na serra<br><a href="${SITE}" style="color:#587660;text-decoration:none;">monteverdemg.com.br</a> · WhatsApp (35) 99848-0456</td></tr>
</table></td></tr></table></body></html>`
}

export async function enviar(para: string | string[], assunto: string, html: string) {
  const chave = Deno.env.get('RESEND_API_KEY')
  if (!chave) { console.warn('RESEND_API_KEY ausente: e-mail não enviado', assunto); return false }
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: 'Monte Verde MG <nao-responda@monteverdemg.com.br>', reply_to: 'monteverdeapp@gmail.com', to: Array.isArray(para) ? para : [para], subject: assunto, html }),
    })
    if (!r.ok) console.warn('resend', r.status, await r.text())
    return r.ok
  } catch (e) { console.warn('resend falhou', String(e)); return false }
}

export const ADMINS = ['monteverdeapp@gmail.com', 'mcoelho.civil@gmail.com']
export { SITE, esc }
