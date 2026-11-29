import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'

function parseDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function iso(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function janela(filter) {
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0)
  const mais = n => { const d = new Date(hoje); d.setDate(hoje.getDate() + n); return d }
  if (filter === 'today') return [hoje, hoje]
  if (filter === 'tomorrow') return [mais(1), mais(1)]
  if (filter === 'weekend') {
    const dow = hoje.getDay() // 0 dom ... 6 sáb
    const sab = dow === 0 ? mais(-1) : mais(6 - dow)
    const dom = new Date(sab); dom.setDate(sab.getDate() + 1)
    return [dow === 0 ? hoje : sab, dom]
  }
  if (filter === '7days') return [hoje, mais(7)]
  if (filter === '30days') return [hoje, mais(30)]
  return [hoje, null]
}

// Sem imagem própria, o evento ganha uma capa ilustrada do portal (public/eventos, feitas em ferramentas/eventos/capas.py)
const CAPAS = ['festival', 'musica', 'cultura', 'gastronomia', 'feiras', 'turismo']
export function capaEvento(e) {
  const t = `${e.title} ${e.description || ''}`.toLowerCase()
  if (/natal|noel|natalin|papai/.test(t)) {
    if (/cantata|coral|música|musica|show/.test(t)) return '/eventos/natal-cantata.webp'
    if (/desfile|contação|contacao|histórias|luzes|parada/.test(t)) return '/eventos/natal-desfile.webp'
    if (/espetáculo|espetaculo|teatro|peça/.test(t)) return '/eventos/natal-espetaculo.webp'
    return '/eventos/natal-luzes.webp'
  }
  if (/espetáculo|espetaculo|teatro/.test(t)) return '/eventos/natal-espetaculo.webp'
  return `/eventos/${CAPAS.includes(e.category) ? e.category : 'festival'}.webp`
}
/** Crédito da imagem quando ela vem de fora (divulgação do organizador). */
export function creditoImagem(url = '') {
  if (!url || url.startsWith('/') || url.includes('supabase.co/storage')) return ''
  if (/monteverde\.org\.br|natalnasmontanhas/.test(url)) return 'Imagem: Divulgação/MOVE'
  return 'Imagem: divulgação'
}
const ajusta = e => ({ ...e, image: e.image_url || capaEvento(e), website: e.link || '', credito: creditoImagem(e.image_url) })

export function useEvents({ filter, category } = {}) {
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let vivo = true
    const [ini, fim] = janela(filter)
    let q = supabase.from('events').select('*').eq('active', true).gte('date_start', iso(ini)).order('date_start')
    if (fim) q = q.lte('date_start', iso(fim))
    if (category) q = q.eq('category', category)
    q.then(({ data }) => { if (vivo) setEvents((data || []).map(ajusta)) })
      .catch(() => { if (vivo) setEvents([]) })
      .finally(() => { if (vivo) setLoading(false) })
    return () => { vivo = false }
  }, [filter, category])

  return { events, loading }
}

export function useEvent(id) {
  const [event, setEvent] = useState(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    if (!id) return
    supabase.from('events').select('*').eq('id', id).maybeSingle()
      .then(({ data }) => setEvent(data ? ajusta(data) : null))
      .catch(() => setEvent(null))
      .finally(() => setLoading(false))
  }, [id])
  return { event, loading }
}

export { parseDate }
