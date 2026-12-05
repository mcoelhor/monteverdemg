import { useEffect, useMemo, useState } from 'react'
import Jornadas from './Jornadas'
import { useNavigate } from 'react-router-dom'
import { MessageCircle, X } from 'lucide-react'
import { AdminLayout } from './AdminLayout'
import { supabase } from '../lib/supabase'

const PERIODOS = [[7, '7 dias'], [30, '30 dias'], [90, '90 dias'], [365, '12 meses']]
const desde = d => new Date(Date.now() - d * 864e5).toISOString()

async function contar(kind, dias) {
  let q = supabase.from('interactions').select('id', { count: 'exact', head: true }).gte('created_at', desde(dias))
  q = Array.isArray(kind) ? q.in('kind', kind) : q.eq('kind', kind)
  const { count } = await q
  return count || 0
}

function Kpi({ rotulo, valor, sub, onClick }) {
  return (
    <button onClick={onClick} className="pressiona rounded-2xl bg-white p-3.5 text-left">
      <span className="block text-xs font-medium text-[#626a63]">{rotulo}</span>
      <span className="num mt-0.5 block text-2xl font-extrabold text-[var(--verde)]">{valor ?? '–'}</span>
      {sub && <span className="block text-[11px] text-[#8a918b]">{sub}</span>}
    </button>
  )
}

function Relatorio({ r, dias, onClose }) {
  const per = { 7: 'Nos últimos 7 dias', 30: 'Nos últimos 30 dias', 90: 'Nos últimos 90 dias', 365: 'Nos últimos 12 meses' }[dias]
  const msg = `Olá, ${r.name}! Aqui é do Portal Monte Verde (monteverdemg.com.br).\n\n${per}, a página de vocês no portal teve ${r.views} visitas de ${r.pessoas} pessoas e gerou ${r.contatos} contatos:\n• ${r.whatsapp} pelo WhatsApp\n• ${r.tel} ligações\n• ${r.rota} pedidos de rota ("como chegar")\n\nAs mensagens que chegam pelo portal começam com "Encontrei vocês no Portal Monte Verde", então dá para conferir na conversa.\n\nQuer que a gente coloque fotos, cardápio e destaque na sua categoria? Respondo por aqui.`
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-3" onClick={onClose}>
      <div className="entra w-full max-w-[460px] rounded-3xl bg-white p-5" onClick={e => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-lg font-bold">{r.name}</h3>
          <button onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--creme)]" aria-label="Fechar"><X size={16} /></button>
        </div>
        <div className="mt-3 grid grid-cols-4 gap-2 text-center">
          {[['Visitas', r.views], ['WhatsApp', r.whatsapp], ['Ligações', r.tel], ['Rotas', r.rota]].map(([k, v]) => (
            <div key={k} className="rounded-xl bg-[var(--creme)] p-2"><b className="num block text-lg">{v}</b><span className="text-[11px] text-[#626a63]">{k}</span></div>
          ))}
        </div>
        <p className="mt-4 text-sm font-semibold">Mensagem pronta para o comerciante</p>
        <textarea readOnly value={msg} rows={9} className="mt-1 w-full rounded-xl bg-[var(--creme)] p-3 text-[13px]" onFocus={e => e.target.select()} />
        <button onClick={() => navigator.clipboard?.writeText(msg)} className="botao botao-pri mt-2 w-full"><MessageCircle size={16} />Copiar mensagem</button>
      </div>
    </div>
  )
}

const NOMES = { '/': 'Início', '/mapa': 'Mapa', '/categorias': 'Explorar', '/busca': 'Busca', '/roteiro': 'Roteiro', '/concierge': 'Concierge', '/uteis': 'Úteis', '/sos': 'Emergência', '/trilhas': 'Trilhas', '/ofertas': 'Ofertas', '/eventos': 'Eventos', '/favoritos': 'Salvos', '/mais': 'Mais', '/anuncie': 'Anuncie', '/meu-negocio': 'Meu negócio', '/totem': 'Totem', '/app': 'Baixar o app' }
const nomePagina = p => NOMES[p] || (p.startsWith('/estabelecimento/') ? 'Lugar: ' + p.slice(17) : p.startsWith('/categoria/') ? 'Categoria: ' + p.slice(11) : p.startsWith('/trilhas/') ? 'Trilha: ' + p.slice(9) : p)

const TIPOS = { visita: 'Visita', view: 'Abriu lugar', whatsapp: 'WhatsApp', tel: 'Ligação', rota: 'Rota', busca: 'Busca', parceiro: 'Parceiro', cupom: 'Oferta', site: 'Site', instagram: 'Instagram', compartilhar: 'Compartilhou', lead: 'Lead', pagina: 'Página' }
const COR = { whatsapp: 'bg-[#e3f4e8] text-[#1d7a3a]', tel: 'bg-[#e6eefb] text-[#2b56a8]', rota: 'bg-[#fbefdf] text-[#9a5b12]', lead: 'bg-[#f6e3ef] text-[#8f2f6b]' }
const quando = t => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

/** Lista de cada clique por trás de um número do painel. */
function Detalhe({ titulo, kinds, dias, onClose }) {
  const [linhas, setLinhas] = useState(null)
  const [modo, setModo] = useState('lista')
  useEffect(() => {
    let vivo = true
    ;(async () => {
      let q = supabase.from('interactions').select('id,kind,business_id,term,source,path,visitor,created_at').gte('created_at', desde(dias)).order('created_at', { ascending: false }).limit(1000)
      if (kinds) q = q.in('kind', kinds)
      const { data } = await q
      const ids = [...new Set((data || []).map(r => r.business_id).filter(Boolean))]
      let nomes = {}
      if (ids.length) {
        const { data: bs } = await supabase.from('businesses').select('id,name,slug').in('id', ids)
        nomes = Object.fromEntries((bs || []).map(b => [b.id, b]))
      }
      // um número curto por aparelho, para ver quem é o mesmo
      const ap = {}; let n = 0
      for (const r of [...(data || [])].reverse()) if (r.visitor && !ap[r.visitor]) ap[r.visitor] = ++n
      if (vivo) setLinhas((data || []).map(r => ({ ...r, lugar: nomes[r.business_id], aparelho: ap[r.visitor] })))
    })()
    return () => { vivo = false }
  }, [kinds, dias])

  const porLugar = useMemo(() => {
    if (!linhas) return []
    const m = new Map()
    for (const r of linhas) {
      const k = r.lugar?.name || (r.kind === 'busca' ? `“${r.term}”` : r.kind === 'visita' ? `Origem: ${r.term || r.source}` : nomePagina(r.term || r.path || '—'))
      const o = m.get(k) || { nome: k, vezes: 0, aparelhos: new Set() }
      o.vezes++; o.aparelhos.add(r.visitor); m.set(k, o)
    }
    return [...m.values()].sort((a, b) => b.vezes - a.vezes)
  }, [linhas])

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-3" onClick={onClose}>
      <div className="entra flex max-h-[88vh] w-full max-w-[560px] flex-col rounded-3xl bg-white p-5" onClick={e => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-2">
          <div><h3 className="text-lg font-bold">{titulo}</h3><p className="text-xs text-[#626a63]">{linhas ? `${linhas.length} registros` : 'Carregando…'} · cada “aparelho nº” é o mesmo celular no mesmo dia</p></div>
          <button onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--creme)]" aria-label="Fechar"><X size={16} /></button>
        </div>
        <div className="mt-3 flex gap-1.5">
          <button onClick={() => setModo('lista')} className={`chip ${modo === 'lista' ? 'ativo' : ''}`}>Um a um</button>
          <button onClick={() => setModo('lugar')} className={`chip ${modo === 'lugar' ? 'ativo' : ''}`}>Agrupado</button>
        </div>
        <div className="mt-2 min-h-0 flex-1 overflow-y-auto">
          {!linhas ? <div className="esqueleto h-40 rounded-xl" /> : linhas.length === 0 ? <p className="py-6 text-center text-sm text-[#626a63]">Nada no período.</p> : modo === 'lugar' ? (
            <ul className="divide-y divide-black/5">
              {porLugar.map(g => (
                <li key={g.nome} className="flex items-center gap-3 py-2 text-sm">
                  <span className="min-w-0 flex-1 truncate font-semibold">{g.nome}</span>
                  <span className="num text-[#626a63]">{g.aparelhos.size} {g.aparelhos.size === 1 ? 'aparelho' : 'aparelhos'}</span>
                  <span className="num w-10 text-right font-bold text-[var(--verde)]">{g.vezes}×</span>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="divide-y divide-black/5">
              {linhas.map(r => (
                <li key={r.id} className="py-2 text-sm">
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${COR[r.kind] || 'bg-[var(--creme)] text-[#4b524c]'}`}>{TIPOS[r.kind] || r.kind}</span>
                    <span className="min-w-0 flex-1 truncate font-semibold">
                      {r.lugar ? <a href={`/estabelecimento/${r.lugar.slug}`} target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">{r.lugar.name}</a>
                        : r.kind === 'busca' ? `“${r.term}” · ${r.results < 0 ? '' : r.results + ' resultados'}`
                        : r.kind === 'visita' ? `Chegou por: ${r.term || r.source}`
                        : nomePagina(r.term || r.path || '')}
                    </span>
                    <span className="num shrink-0 text-xs text-[#8a918b]">{quando(r.created_at)}</span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-[#8a918b]">aparelho nº {r.aparelho || '?'} · origem {r.source || '—'}{r.path && r.kind !== 'pagina' ? ` · na página ${nomePagina(r.path)}` : ''}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}

/** Audiência: pessoas por dia (barras), páginas mais vistas, totem e app. */
function Audiencia({ dias }) {
  const [a, setA] = useState(null)
  useEffect(() => {
    let vivo = true; setA(null)
    supabase.rpc('admin_audiencia', { dias }).then(({ data }) => { if (vivo) setA(data || { por_dia: [], paginas: [] }) })
    return () => { vivo = false }
  }, [dias])
  if (!a) return <div className="esqueleto mt-5 h-48 rounded-2xl" />
  const max = Math.max(1, ...a.por_dia.map(d => d.pessoas))
  const ultimos = a.por_dia.slice(-31)
  return (
    <section className="mt-5 rounded-2xl bg-white p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-bold">Audiência</h2>
        <p className="text-xs text-[#626a63]"><span className="num font-bold text-[var(--verde)]">{a.pessoas || 0}</span> pessoas no período · totem <span className="num font-semibold">{a.totem || 0}</span> · app <span className="num font-semibold">{a.app || 0}</span></p>
      </div>
      {ultimos.length === 0 ? <p className="mt-3 text-sm text-[#626a63]">Ainda sem visitas registradas no período.</p> : (
        <div className="mt-3 flex h-28 items-end gap-[3px]" role="img" aria-label="Pessoas por dia">
          {ultimos.map(d => (
            <div key={d.dia} className="group relative flex-1">
              <div className="rounded-t bg-[var(--verde)]/80" style={{ height: `${Math.max(4, (d.pessoas / max) * 100)}%` }} title={`${new Date(d.dia + 'T12:00').toLocaleDateString('pt-BR')}: ${d.pessoas} pessoas, ${d.paginas} páginas, ${d.contatos} contatos`} />
            </div>
          ))}
        </div>
      )}
      {a.paginas.length > 0 && (
        <>
          <h3 className="mt-4 text-sm font-bold">Páginas mais vistas</h3>
          <ul className="mt-1 divide-y divide-black/5">
            {a.paginas.slice(0, 10).map(p => (
              <li key={p.pagina} className="flex items-center gap-3 py-1.5 text-sm">
                <span className="min-w-0 flex-1 truncate">{nomePagina(p.pagina)}</span>
                <span className="num text-[#626a63]">{p.pessoas} pessoas</span>
                <span className="num w-14 text-right font-semibold">{p.vezes}×</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

export function AdminDashboard() {
  const navigate = useNavigate()
  const [dias, setDias] = useState(30)
  const [k, setK] = useState({})
  const [rank, setRank] = useState(null)
  const [vazias, setVazias] = useState([])
  const [origens, setOrigens] = useState(null)
  const [aberto, setAberto] = useState(null)
  const [det, setDet] = useState(null)
  const [jornadas, setJornadas] = useState(false)
  const ver = (titulo, kinds) => () => setDet({ titulo, kinds })

  useEffect(() => {
    let vivo = true
    setRank(null)
    Promise.all([
      contar('view', dias), contar('whatsapp', dias), contar('tel', dias), contar('rota', dias),
      contar('busca', dias), contar('parceiro', dias),
      supabase.from('leads').select('id', { count: 'exact', head: true }).eq('status', 'novo'),
      supabase.from('businesses').select('id', { count: 'exact', head: true }).eq('status', 'active'),
      supabase.rpc('ranking', { dias }),
      supabase.rpc('buscas', { dias, so_vazias: true }),
      supabase.rpc('origens', { dias }),
      contar('visita', dias),
      contar('cupom', dias),
      contar(['site', 'instagram', 'compartilhar'], dias),
    ]).then(([view, wa, tel, rota, busca, parc, leads, lugares, rk, bv, og, visitas, cupons, outros]) => {
      if (!vivo) return
      setK({ view, wa, tel, rota, busca, parc, visitas, cupons, outros, leads: leads.count || 0, lugares: lugares.count || 0 })
      setRank(rk.data || [])
      setVazias((bv.data || []).slice(0, 8))
      setOrigens(og.data || [])
    })
    return () => { vivo = false }
  }, [dias])

  return (
    <AdminLayout>
      <div className="flex gap-1.5 overflow-x-auto pb-3 scrollbar-hide">
        {PERIODOS.map(([d, r]) => <button key={d} onClick={() => setDias(d)} className={`chip ${dias === d ? 'ativo' : ''}`}>{r}</button>)}
      </div>

      <button onClick={() => setJornadas(true)} className="mb-2 flex w-full items-center justify-between rounded-[var(--raio)] bg-[var(--verde)] px-4 py-3.5 text-left text-white">
        <span><span className="block text-[15px] font-bold">Como foi cada visita</span><span className="block text-xs opacity-80">de onde veio, o que viu, o que perguntou ao concierge, se virou contato</span></span>
        <span className="text-xl">→</span>
      </button>
      <div className="grid grid-cols-2 gap-2">
        <Kpi rotulo="Visitas" valor={k.visitas} sub="uma por aparelho por dia · ver origens" onClick={ver('Visitas', ['visita'])} />
        <Kpi rotulo="Leads aguardando" valor={k.leads} sub="toque para responder" onClick={() => navigate('/bastidores-mv/leads')} />
        <Kpi rotulo="Contatos gerados" valor={k.wa == null ? null : k.wa + k.tel + k.rota} sub="WhatsApp + ligação + rota" onClick={ver('Contatos gerados', ['whatsapp', 'tel', 'rota'])} />
        <Kpi rotulo="Visitas a lugares" valor={k.view} sub="quais páginas abriram" onClick={ver('Visitas a lugares', ['view'])} />
        <Kpi rotulo="Buscas" valor={k.busca} onClick={ver('Buscas', ['busca'])} />
        <Kpi rotulo="WhatsApp" valor={k.wa} onClick={ver('WhatsApp', ['whatsapp'])} />
        <Kpi rotulo="Ligações" valor={k.tel} onClick={ver('Ligações', ['tel'])} />
        <Kpi rotulo="Ofertas usadas" valor={k.cupons} sub="mostradas no balcão" onClick={ver('Ofertas usadas', ['cupom'])} />
        <Kpi rotulo="Cliques nos parceiros" valor={k.parc} sub="Toca + Construtora" onClick={ver('Cliques nos parceiros', ['parceiro'])} />
        <Kpi rotulo="Site, Instagram e compartilhar" valor={k.outros} onClick={ver('Site, Instagram e compartilhar', ['site', 'instagram', 'compartilhar'])} />
        <Kpi rotulo="Lugares ativos" valor={k.lugares} onClick={() => navigate('/bastidores-mv/empresas')} />
        <Kpi rotulo="Tudo o que aconteceu" valor="Ver" sub="cada clique e página, em ordem" onClick={ver('Tudo o que aconteceu', null)} />
      </div>

      <Audiencia dias={dias} />

      <section className="mt-5 rounded-2xl bg-white p-4">
        <h2 className="font-bold">De onde vêm</h2>
        <p className="text-xs text-[#626a63]">Origem do primeiro acesso de cada aparelho: QR code e links com utm_source, Instagram, Google, app instalado ou direto.</p>
        {origens === null ? <div className="esqueleto mt-3 h-16 rounded-xl" /> : origens.length === 0 ? (
          <p className="mt-3 text-sm text-[#626a63]">Ainda sem visitas registradas no período.</p>
        ) : (
          <ul className="mt-2 divide-y divide-black/5">
            {origens.slice(0, 12).map(o => (
              <li key={o.source} className="flex items-center gap-3 py-2 text-sm">
                <span className="min-w-0 flex-1 truncate font-semibold">{o.source}</span>
                <span className="num text-[#626a63]">{o.visitantes} {o.visitantes === 1 ? 'pessoa' : 'pessoas'}</span>
                <span className="num w-16 text-right font-bold text-[var(--verde)]">{o.cliques} <span className="text-[11px] font-medium text-[#626a63]">contatos</span></span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-5 rounded-2xl bg-white p-4">
        <h2 className="font-bold">Mais procurados</h2>
        <p className="text-xs text-[#626a63]">Toque em um lugar para gerar o relatório do comerciante.</p>
        {rank === null ? <div className="esqueleto mt-3 h-24 rounded-xl" /> : rank.length === 0 ? (
          <p className="mt-3 text-sm text-[#626a63]">Ainda sem dados. Os números aparecem quando o app recebe visitas (a sua não conta).</p>
        ) : (
          <ol className="mt-2 divide-y divide-black/5">
            {rank.slice(0, 20).map((r, i) => (
              <li key={r.business_id}>
                <button onClick={() => setAberto(r)} className="flex w-full items-center gap-3 py-2.5 text-left">
                  <span className="num w-5 text-xs text-[#8a918b]">{i + 1}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{r.name}</span><span className="text-[11px] text-[#626a63]">{r.urgency_group} · {r.views} visitas</span></span>
                  <span className="num text-sm font-bold text-[var(--verde)]">{r.contatos}</span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </section>

      {vazias.length > 0 && (
        <section className="mt-3 rounded-2xl bg-white p-4">
          <h2 className="font-bold">Buscas sem resultado</h2>
          <p className="text-xs text-[#626a63]">É o que falta cadastrar.</p>
          <ul className="mt-2 space-y-1">{vazias.map(b => <li key={b.term} className="flex justify-between text-sm"><span>{b.term}</span><b className="num text-[#8a3b2e]">{b.vezes}</b></li>)}</ul>
        </section>
      )}

      {jornadas && <Jornadas dias={dias} nomePagina={nomePagina} onClose={() => setJornadas(false)} />}
      {det && <Detalhe {...det} dias={dias} onClose={() => setDet(null)} />}
      {aberto && <Relatorio r={aberto} dias={dias} onClose={() => setAberto(null)} />}
    </AdminLayout>
  )
}
