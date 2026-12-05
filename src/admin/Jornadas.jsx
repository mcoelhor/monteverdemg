import { useEffect, useMemo, useState } from 'react'
import { X, Download, Search, MessageCircle, Phone, MapPin, Sparkles, Eye, MousePointerClick, LogIn } from 'lucide-react'
import { supabase } from '../lib/supabase'

// "Como foi cada visita": junta tudo o que um aparelho fez no dia (de onde veio, páginas,
// buscas, conversa com o concierge, contatos) e conta em linguagem simples.

const hora = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
const dia = t => new Date(t).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })

function origemTexto(term = '', source = '') {
  const t = String(term || source || '').toLowerCase()
  if (!t || t === 'direto') return 'direto (digitou o endereço, link no WhatsApp ou favorito)'
  if (t.startsWith('totem')) return `pelo QR code do totem (${t.split(/[:/]/)[1] || ''})`
  if (t.includes('google')) return 'pelo Google'
  if (t.includes('facebook') || t === 'fb') return 'pelo Facebook'
  if (t.includes('ig') || t.includes('instagram')) return 'pelo Instagram'
  if (t.includes('wl.co') || t.includes('whats')) return 'por um link no WhatsApp'
  if (t.includes('qr')) return 'por QR code'
  return `por ${t}`
}

const CONTATO = ['whatsapp', 'tel', 'rota', 'lead', 'site', 'instagram', 'cupom', 'parceiro']

function passo(r, nomes, nomePagina) {
  const lugar = nomes[r.business_id]?.name || 'um lugar'
  switch (r.kind) {
    case 'pagina': return { icone: Eye, texto: `Abriu ${nomePagina(r.term || r.path || '/')}` }
    case 'view': return { icone: Eye, texto: `Viu a página de ${lugar}` }
    case 'busca':
      // o concierge e o roteiro também registram o pedido como busca
      if (/^concierge:/i.test(r.term || '')) return { icone: Sparkles, texto: `Perguntou ao concierge: “${r.term.slice(10)}”` }
      if (/^roteiro:/i.test(r.term || '')) { const [, d, q, g] = r.term.split(':'); return { icone: Sparkles, texto: `Montou um roteiro: ${String(d || '').replace('d', ' dia(s)')}${q ? ', ' + q : ''}${g ? ', ' + g.replace(/\+/g, ' e ') : ''}` } }
      return { icone: Search, texto: `Buscou “${r.term}”`, extra: r.results === 0 ? 'não achou nada' : r.results > 0 ? `${r.results} resultados` : '', alerta: r.results === 0 }
    case 'whatsapp': return { icone: MessageCircle, texto: `Chamou no WhatsApp: ${lugar}`, forte: true }
    case 'tel': return { icone: Phone, texto: `Ligou para ${lugar}`, forte: true }
    case 'rota': return { icone: MapPin, texto: `Pediu a rota até ${lugar}`, forte: true }
    case 'site': return { icone: MousePointerClick, texto: `Abriu o site de ${lugar}`, forte: true }
    case 'instagram': return { icone: MousePointerClick, texto: `Abriu o Instagram de ${lugar}`, forte: true }
    case 'compartilhar': return { icone: MousePointerClick, texto: `Compartilhou ${r.business_id ? lugar : 'uma página'}` }
    case 'cupom': return { icone: MousePointerClick, texto: `Mostrou a oferta de ${lugar} no balcão`, forte: true }
    case 'parceiro': return { icone: MousePointerClick, texto: `Clicou no parceiro ${r.term || ''}`, forte: true }
    case 'lead': return { icone: MousePointerClick, texto: 'Mandou um pedido de contato (veja em Leads)', forte: true }
    default: return { icone: MousePointerClick, texto: `${r.kind} ${r.term || ''}` }
  }
}

/** Monta as visitas: um aparelho em um dia. */
function montar(linhas, conversas, nomes, nomePagina) {
  const grupos = new Map()
  for (const r of linhas) {
    if (!r.visitor) continue
    const g = grupos.get(r.visitor) || { id: r.visitor, eventos: [], conversas: [] }
    g.eventos.push(r); grupos.set(r.visitor, g)
  }
  for (const c of conversas) {
    const g = grupos.get(c.visitante) || { id: c.visitante || 'c' + c.id, eventos: [], conversas: [] }
    g.conversas.push(c); grupos.set(g.id, g)
  }
  return [...grupos.values()].map(g => {
    const visita = g.eventos.find(e => e.kind === 'visita')
    const linha = []
    for (const e of g.eventos) {
      if (e.kind === 'visita') continue
      const p = passo(e, nomes, nomePagina)
      const ant = linha[linha.length - 1]
      if (ant && ant.texto === p.texto && !ant.conversa) continue // repetido em seguida
      // "Abriu Lugar: x" logo antes de "Viu a página de X" é a mesma coisa
      if (e.kind === 'view' && ant?.texto?.startsWith('Abriu Lugar:')) linha.pop()
      linha.push({ ...p, em: e.created_at })
    }
    for (const c of g.conversas) linha.push({ icone: Sparkles, conversa: c, em: c.criado_em, texto: `Perguntou ao concierge: “${c.pergunta}”` })
    linha.sort((a, b) => new Date(a.em) - new Date(b.em))
    const inicio = visita?.created_at || linha[0]?.em
    const fim = linha[linha.length - 1]?.em || inicio
    const contatos = g.eventos.filter(e => CONTATO.includes(e.kind))
    const semResultado = g.eventos.filter(e => e.kind === 'busca' && e.results === 0 && !/^(concierge|roteiro):/i.test(e.term || ''))
    const usouConcierge = g.conversas.length + g.eventos.filter(e => e.kind === 'busca' && /^concierge:/i.test(e.term || '')).length
    return {
      id: g.id, inicio, fim, linha,
      origem: visita ? origemTexto(visita.term, visita.source) : 'origem não registrada',
      origemBruta: String(visita?.term || '').toLowerCase(),
      app: /app/.test(visita?.source || '') ? visita.source : '',
      entrada: linha.find(p => p.texto.startsWith('Abriu') || p.texto.startsWith('Viu'))?.texto.replace(/^Abriu |^Viu a página de /, '') || '',
      contatos, semResultado, concierge: usouConcierge,
      minutos: Math.max(0, Math.round((new Date(fim) - new Date(inicio)) / 60000)),
    }
  }).filter(v => v.linha.length).sort((a, b) => new Date(b.inicio) - new Date(a.inicio))
}

function resumo(v, nomes) {
  const partes = [`Chegou ${v.origem}`]
  if (v.entrada) partes.push(`entrou por ${v.entrada}`)
  partes.push(`ficou ${v.minutos < 1 ? 'menos de 1 min' : v.minutos + ' min'}`)
  let fim
  if (v.contatos.length) {
    const c = v.contatos[0]
    const lugar = nomes[c.business_id]?.name
    fim = `e virou contato${lugar ? `: ${lugar}` : ''}${v.contatos.length > 1 ? ` (+${v.contatos.length - 1})` : ''}`
  } else fim = 'e saiu sem chamar ninguém'
  return `${partes.join(', ')} ${fim}.`
}

/** Planilha (CSV que abre no Excel): uma linha por passo de cada visita. */
function exportar(lista, filtro) {
  const cel = v => `"${String(v ?? '').replace(/"/g, '""').replace(/\s+/g, ' ').trim()}"`
  const linhas = [['Visita', 'Data', 'Hora', 'Origem', 'Entrou por', 'Minutos', 'Virou contato', 'Usou concierge', 'Hora do passo', 'Passo', 'Detalhe', 'Resposta do concierge', 'Lugares indicados']]
  lista.forEach((v, i) => {
    const base = [i + 1, new Date(v.inicio).toLocaleDateString('pt-BR'), hora(v.inicio), v.origem, v.entrada, v.minutos, v.contatos.length ? 'sim' : 'não', v.concierge ? 'sim' : 'não']
    if (!v.linha.length) linhas.push([...base, '', '', '', '', ''])
    for (const p of v.linha) linhas.push([...base, hora(p.em), p.texto, p.extra || '', p.conversa?.resposta || '', (p.conversa?.lugares || []).join(', ')])
  })
  const csv = '\ufeff' + linhas.map(l => l.map(cel).join(';')).join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  a.download = `visitas-monteverdemg-${filtro}-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

const FILTROS = [
  ['todas', 'Todas'], ['contato', 'Viraram contato'], ['concierge', 'Usaram o concierge'],
  ['google', 'Vieram do Google'], ['social', 'Instagram/Facebook'], ['nada', 'Buscaram e não acharam'],
]

export default function Jornadas({ dias, nomePagina, onClose }) {
  const [dados, setDados] = useState(null)
  const [filtro, setFiltro] = useState('todas')
  const [aberta, setAberta] = useState(null)

  useEffect(() => {
    let vivo = true
    ;(async () => {
      const desde = new Date(Date.now() - dias * 864e5).toISOString()
      const [{ data: linhas }, { data: conversas }] = await Promise.all([
        supabase.from('interactions').select('id,kind,business_id,term,results,source,path,visitor,created_at').gte('created_at', desde).order('created_at').limit(6000),
        supabase.from('concierge_conversas').select('id,criado_em,visitante,pergunta,resposta,lugares').gte('criado_em', desde).order('criado_em').limit(1000),
      ])
      const ids = [...new Set((linhas || []).map(r => r.business_id).filter(Boolean))]
      const slugs = [...new Set((conversas || []).flatMap(c => c.lugares || []))]
      let nomes = {}, porSlug = {}
      if (ids.length) {
        const { data } = await supabase.from('businesses').select('id,name,slug').in('id', ids)
        nomes = Object.fromEntries((data || []).map(b => [b.id, b]))
      }
      if (slugs.length) {
        const { data } = await supabase.from('businesses').select('name,slug').in('slug', slugs)
        porSlug = Object.fromEntries((data || []).map(b => [b.slug, b.name]))
      }
      if (vivo) setDados({ visitas: montar(linhas || [], conversas || [], nomes, nomePagina), nomes, porSlug })
    })()
    return () => { vivo = false }
  }, [dias, nomePagina])

  const lista = useMemo(() => {
    if (!dados) return []
    return dados.visitas.filter(v =>
      filtro === 'todas' ? true
        : filtro === 'contato' ? v.contatos.length
        : filtro === 'concierge' ? v.concierge
        : filtro === 'google' ? v.origemBruta.includes('google')
        : filtro === 'social' ? /ig|insta|facebook/.test(v.origemBruta)
        : v.semResultado.length)
  }, [dados, filtro])

  const n = k => dados ? dados.visitas.filter(v => k(v)).length : 0

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-3" onClick={onClose}>
      <div className="entra flex max-h-[92vh] w-full max-w-[620px] flex-col rounded-3xl bg-white p-5" onClick={e => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold">Como foi cada visita</h3>
            <p className="text-xs text-[#626a63]">Cada cartão é um aparelho em um dia, sem nome. Toque para ver o passo a passo.</p>
          </div>
          <div className="flex shrink-0 gap-1.5">
            <button onClick={() => exportar(lista, filtro)} disabled={!lista.length} className="flex h-9 items-center gap-1.5 rounded-xl bg-[var(--creme)] px-3 text-xs font-semibold disabled:opacity-40" title="Baixar planilha"><Download size={15} />Exportar</button>
            <button onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--creme)]" aria-label="Fechar"><X size={16} /></button>
          </div>
        </div>

        {dados && (
          <p className="mt-3 rounded-2xl bg-[var(--creme)] px-3 py-2 text-[13px] leading-snug">
            <b>{dados.visitas.length}</b> visitas · <b>{n(v => v.contatos.length)}</b> viraram contato · <b>{n(v => v.concierge)}</b> usaram o concierge · <b>{n(v => v.origemBruta.includes('google'))}</b> vieram do Google · <b>{n(v => v.semResultado.length)}</b> buscaram algo que não temos
          </p>
        )}

        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
          {FILTROS.map(([id, r]) => <button key={id} onClick={() => setFiltro(id)} className={`chip shrink-0 ${filtro === id ? 'ativo' : ''}`}>{r}</button>)}
        </div>

        <div className="mt-2 min-h-0 flex-1 overflow-y-auto">
          {!dados ? <div className="esqueleto h-48 rounded-xl" /> : lista.length === 0 ? <p className="py-8 text-center text-sm text-[#626a63]">Nenhuma visita assim no período.</p> : (
            <ul className="space-y-2">
              {lista.map(v => (
                <li key={v.id} className="rounded-2xl border border-black/10">
                  <button onClick={() => setAberta(aberta === v.id ? null : v.id)} className="w-full p-3 text-left">
                    <div className="flex items-center gap-2 text-[11px] text-[#8a918b]">
                      <span className="capitalize">{dia(v.inicio)}</span><span>· {hora(v.inicio)}</span>
                      {v.app && <span>· {v.app}</span>}
                      <span className="ml-auto flex gap-1">
                        {v.contatos.length > 0 && <span className="rounded-full bg-[#e3f4e8] px-2 py-0.5 font-semibold text-[#1d7a3a]">contato</span>}
                        {v.concierge > 0 && <span className="rounded-full bg-[#efe8fb] px-2 py-0.5 font-semibold text-[#5b3aa8]">concierge</span>}
                        {v.semResultado.length > 0 && <span className="rounded-full bg-[#fbe9e6] px-2 py-0.5 font-semibold text-[#a3392b]">não achou</span>}
                      </span>
                    </div>
                    <p className="mt-1 text-[14px] leading-snug">{resumo(v, dados.nomes)}</p>
                  </button>
                  {aberta === v.id && (
                    <ol className="border-t border-black/5 px-3 pb-3 pt-2">
                      <li className="flex gap-2 py-1 text-[13px]"><LogIn size={15} className="mt-0.5 shrink-0 text-[var(--musgo)]" /><span className="w-11 shrink-0 text-[#8a918b]">{hora(v.inicio)}</span><span>Chegou {v.origem}</span></li>
                      {v.linha.map((p, i) => {
                        const Icone = p.icone
                        return (
                          <li key={i} className="flex gap-2 py-1 text-[13px]">
                            <Icone size={15} className={`mt-0.5 shrink-0 ${p.forte ? 'text-[#1d7a3a]' : p.conversa ? 'text-[#5b3aa8]' : p.alerta ? 'text-[#a3392b]' : 'text-[#8a918b]'}`} />
                            <span className="w-11 shrink-0 text-[#8a918b]">{hora(p.em)}</span>
                            <span className={`min-w-0 flex-1 ${p.forte ? 'font-semibold text-[#1d7a3a]' : ''}`}>
                              {p.texto}{p.extra ? <span className={p.alerta ? ' text-[#a3392b]' : ' text-[#8a918b]'}> · {p.extra}</span> : null}
                              {p.conversa && (
                                <span className="mt-1 block rounded-xl bg-[#f5f1fb] px-2.5 py-2 text-[12.5px] leading-snug text-[#3b3446]">
                                  <b>Concierge:</b> {p.conversa.resposta || '(sem resposta)'}
                                  {p.conversa.lugares?.length > 0 && <span className="mt-1 block text-[11.5px] text-[#6b6478]">Indicou: {p.conversa.lugares.map(s => dados.porSlug[s] || s).join(', ')}</span>}
                                </span>
                              )}
                            </span>
                          </li>
                        )
                      })}
                    </ol>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
        <p className="mt-2 text-[11px] leading-snug text-[#8a918b]">O Google não informa o que a pessoa digitou na busca dele; essas palavras aparecem no Search Console. As conversas do concierge ficam guardadas por 90 dias e começaram a ser gravadas em 05/12.</p>
      </div>
    </div>
  )
}
