# Gera os modelos de e-mail do Supabase Auth (HTML de e-mail: tabelas e estilos inline).
SITE = 'https://www.monteverdemg.com.br'
CAB = SITE + '/email/cabecalho.jpg'
LOGO = SITE + '/marca/logo-horizontal-escuro.png'

def layout(previa, titulo, texto, botao, rodape_extra=''):
    return f'''<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>{titulo}</title></head>
<body style="margin:0;padding:0;background:#f8f6f1;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">{previa}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8f6f1;">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e6ded6;border-radius:18px;overflow:hidden;">
<tr><td style="padding:0;"><img src="{CAB}" width="560" alt="Amanhecer na serra com araucárias, neblina e um chalé em Monte Verde" style="display:block;width:100%;height:auto;border:0;"></td></tr>
<tr><td style="padding:28px 32px 4px 32px;font-family:Georgia,'Times New Roman',serif;">
<img src="{LOGO}" width="170" alt="Monte Verde MG" style="display:block;width:170px;height:auto;border:0;margin:0 0 18px 0;">
<h1 style="margin:0;font-size:28px;line-height:1.2;font-weight:600;color:#2b2f2a;">{titulo}</h1>
</td></tr>
<tr><td style="padding:12px 32px 8px 32px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#555b56;">{texto}</td></tr>
<tr><td align="left" style="padding:16px 32px 8px 32px;">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:999px;background:#587660;">
<a href="{{{{ .ConfirmationURL }}}}" style="display:inline-block;padding:15px 30px;font-family:Arial,Helvetica,sans-serif;font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:999px;">{botao}</a>
</td></tr></table>
</td></tr>
<tr><td style="padding:14px 32px 28px 32px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;color:#7b817c;">
O botão não funcionou? Copie e cole este endereço no navegador:<br><a href="{{{{ .ConfirmationURL }}}}" style="color:#587660;word-break:break-all;">{{{{ .ConfirmationURL }}}}</a>
{rodape_extra}
</td></tr>
<tr><td style="padding:18px 32px;background:#f1efe8;border-top:1px solid #e6ded6;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#7b817c;">
<b style="color:#2b2f2a;">Monte Verde MG</b> · o guia da vila na serra<br>
<a href="{SITE}" style="color:#587660;text-decoration:none;">monteverdemg.com.br</a> · WhatsApp (35) 99848-0456<br>
Você recebeu este e-mail porque ele foi pedido no site com o endereço {{{{ .Email }}}}. Se não foi você, é só ignorar.
</td></tr>
</table>
</td></tr></table>
</body></html>
'''

modelos = {
  'confirmar': ('Confirme seu e-mail · Monte Verde MG',
    layout('Falta só um toque para ativar sua conta no guia de Monte Verde.', 'Confirme seu e-mail',
      'Que bom ter você por aqui! Toque no botão abaixo para confirmar seu e-mail e ativar sua conta no <b style="color:#2b2f2a;">Monte Verde MG</b>. Depois disso, você salva lugares, monta roteiros e encontra tudo de novo em qualquer aparelho.',
      'Confirmar meu e-mail')),
  'link': ('Seu link de acesso · Monte Verde MG',
    layout('Seu link para entrar no guia de Monte Verde. Vale por pouco tempo.', 'Seu link de acesso',
      'Toque no botão abaixo para entrar no <b style="color:#2b2f2a;">Monte Verde MG</b>. Por segurança, o link vale por pouco tempo e só pode ser usado uma vez. Abra no mesmo aparelho em que você pediu.',
      'Entrar no guia')),
  'senha': ('Crie uma nova senha · Monte Verde MG',
    layout('Pedido de troca de senha no guia de Monte Verde.', 'Crie uma nova senha',
      'Recebemos um pedido para trocar a senha da sua conta no <b style="color:#2b2f2a;">Monte Verde MG</b>. Toque no botão abaixo para criar uma nova. Se não foi você, ignore este e-mail: sua senha continua a mesma.',
      'Criar nova senha')),
  'troca': ('Confirme o novo e-mail · Monte Verde MG',
    layout('Confirme o novo endereço de e-mail da sua conta.', 'Confirme o novo e-mail',
      'Você pediu para trocar o e-mail da sua conta no <b style="color:#2b2f2a;">Monte Verde MG</b> para <b style="color:#2b2f2a;">{{ .NewEmail }}</b>. Toque no botão abaixo para confirmar.',
      'Confirmar novo e-mail')),
}
import json
for k, (assunto, html) in modelos.items():
    open(f'{k}.html', 'w').write(html)
json.dump({k: v[0] for k, v in modelos.items()}, open('assuntos.json', 'w'), ensure_ascii=False, indent=1)
print({k: len(v[1]) for k, v in modelos.items()})
