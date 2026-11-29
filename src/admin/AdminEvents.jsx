import { useEffect, useRef, useState } from 'react'
import { Plus, ImagePlus } from 'lucide-react'
import { capaEvento } from '../hooks/useEvents'
import { AdminLayout } from './AdminLayout'
import { supabase } from '../lib/supabase'

const FOTOS = 'https://isotmggdbtqlyvddxmpe.supabase.co/storage/v1/object/public/fotos/'

/** Reduz para no máximo 1400px e converte em webp antes de enviar. */
function preparar(arquivo) {
  return new Promise((ok, falha) => {
    const img = new Image()
    img.onload = () => {
      const k = Math.min(1, 1400 / Math.max(img.width, img.height))
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
      c.toBlob(b => b ? ok(b) : falha(new Error('imagem')), 'image/webp', 0.85)
    }
    img.onerror = falha; img.src = URL.createObjectURL(arquivo)
  })
}

const VAZIO = { title: '', description: '', category: 'cultura', date_start: '', date_end: '', time_start: '', location: '', image_url: '', link: '', active: true }

export function AdminEvents() {
  const [lista, setLista] = useState(null)
  const [novo, setNovo] = useState(null)
  const [erro, setErro] = useState('')
  const carregar = () => supabase.from('events').select('*').order('date_start', { ascending: false }).then(({ data }) => setLista(data || []))
  useEffect(() => { carregar() }, [])
  const set = k => e => setNovo(v => ({ ...v, [k]: e.target.value }))

  async function salvar() {
    if (!novo.title || !novo.date_start) return setErro('Informe título e data.')
    const { error } = await supabase.from('events').insert({ ...novo, date_end: novo.date_end || null })
    if (error) return setErro(error.message)
    setNovo(null); setErro(''); carregar()
  }
  const [msg, setMsg] = useState('')
  async function decidir(ev, acao) {
    setMsg('')
    const { error } = await supabase.functions.invoke('enviar-evento', { body: { acao, id: ev.id } })
    if (error) { let m = 'Não deu certo.'; try { m = (await error.context.json()).erro || m } catch { /* */ } setMsg(m) }
    else setMsg(acao === 'aprovar' ? 'Aprovado. Quem enviou recebeu um e-mail.' : 'Recusado. Quem enviou foi avisado por e-mail.')
    carregar()
  }
  const arquivo = useRef(null)
  const [alvo, setAlvo] = useState(null)
  const [enviando, setEnviando] = useState(null)
  function escolherFoto(ev) { setAlvo(ev); arquivo.current?.click() }
  async function enviarFoto(e) {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f || !alvo) return
    setEnviando(alvo.id); setMsg('')
    try {
      const nome = `eventos/${alvo.id}-${Date.now()}.webp`
      const { error } = await supabase.storage.from('fotos').upload(nome, await preparar(f), { contentType: 'image/webp' })
      if (error) throw error
      const r = await supabase.from('events').update({ image_url: FOTOS + nome }).eq('id', alvo.id)
      if (r.error) throw r.error
      setMsg('Foto colocada no evento.')
    } catch (err) { setMsg('Não consegui enviar a foto: ' + (err.message || err)) }
    setEnviando(null); carregar()
  }
  async function linkFoto(ev) {
    const url = prompt('Cole o link da imagem (ou deixe vazio para voltar à capa ilustrada):', ev.image_url || '')
    if (url === null) return
    await supabase.from('events').update({ image_url: url.trim() }).eq('id', ev.id); carregar()
  }
  async function alternar(ev) { await supabase.from('events').update({ active: !ev.active }).eq('id', ev.id); carregar() }

  const campo = 'w-full rounded-xl bg-[var(--creme)] px-3 py-2.5 text-sm'
  return (
    <AdminLayout>
      {!novo ? (
        <button onClick={() => setNovo({ ...VAZIO })} className="botao botao-pri w-full"><Plus size={16} />Novo evento</button>
      ) : (
        <div className="entra space-y-2.5 rounded-2xl bg-white p-4">
          <input className={campo} placeholder="Título" value={novo.title} onChange={set('title')} />
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-[#626a63]">Início<input type="date" className={campo} value={novo.date_start} onChange={set('date_start')} /></label>
            <label className="text-xs text-[#626a63]">Fim<input type="date" className={campo} value={novo.date_end} onChange={set('date_end')} /></label>
          </div>
          <input className={campo} placeholder="Horário (ex.: 19h)" value={novo.time_start} onChange={set('time_start')} />
          <input className={campo} placeholder="Local" value={novo.location} onChange={set('location')} />
          <select className={campo} value={novo.category} onChange={set('category')}>
            {['musica', 'gastronomia', 'festival', 'turismo', 'feiras', 'cultura'].map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <textarea className={campo} rows={2} placeholder="Descrição" value={novo.description} onChange={set('description')} />
          <input className={campo} placeholder="Link da imagem (opcional)" value={novo.image_url} onChange={set('image_url')} />
          <input className={campo} placeholder="Link de ingressos ou site (opcional)" value={novo.link} onChange={set('link')} />
          {erro && <p className="text-sm text-[#8a3b2e]">{erro}</p>}
          <div className="flex gap-2"><button onClick={() => setNovo(null)} className="botao botao-sec flex-1">Cancelar</button><button onClick={salvar} className="botao botao-pri flex-1">Salvar</button></div>
        </div>
      )}
      {msg && <p className="mt-3 rounded-2xl bg-white p-3 text-sm font-semibold">{msg}</p>}
      {lista?.some(e => e.status === 'pendente') && (
        <div className="mt-3 rounded-2xl bg-white p-3.5">
          <p className="text-sm font-bold">Enviados por visitantes, para aprovar</p>
          {lista.filter(e => e.status === 'pendente').map(ev => (
            <div key={ev.id} className="mt-3 border-t border-black/5 pt-3">
              <p className="text-sm font-semibold">{ev.title}</p>
              <p className="text-[12px] text-[#626a63]">{new Date(ev.date_start + 'T12:00').toLocaleDateString('pt-BR')}{ev.time_start ? ' · ' + ev.time_start : ''} · {ev.location}</p>
              {ev.description && <p className="mt-1 text-[13px]">{ev.description}</p>}
              <p className="mt-1 text-[12px] text-[#626a63]">{ev.contato ? 'Contato: ' + ev.contato + ' · ' : ''}{ev.link ? <a href={ev.link} target="_blank" rel="noreferrer" className="underline">link</a> : 'sem link'}</p>
              <div className="mt-2 flex gap-2"><button onClick={() => decidir(ev, 'aprovar')} className="botao botao-pri flex-1">Aprovar</button><button onClick={() => decidir(ev, 'recusar')} className="botao botao-sec flex-1">Recusar</button></div>
            </div>
          ))}
        </div>
      )}
      <input ref={arquivo} type="file" accept="image/*" className="hidden" onChange={enviarFoto} />
      <p className="mt-4 text-xs text-[#626a63]">Toque na miniatura para colocar uma foto do celular, ou em “Link” para colar o endereço de uma imagem. Sem foto, o evento usa a capa ilustrada.</p>
      <ul className="mt-2 divide-y divide-black/5 overflow-hidden rounded-2xl bg-white">
        {lista === null ? <li className="esqueleto h-20" /> : lista.length === 0 ? <li className="p-4 text-sm text-[#626a63]">Nenhum evento cadastrado.</li> : lista.filter(e => e.status !== 'pendente').map(ev => (
          <li key={ev.id} className="flex items-center gap-3 p-3.5">
            <button onClick={() => escolherFoto(ev)} className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg" aria-label="Trocar foto">
              <img src={ev.image_url || capaEvento(ev)} alt="" className={`h-full w-full object-cover ${enviando === ev.id ? 'opacity-40' : ''}`} />
              {!ev.image_url && <span className="absolute inset-0 flex items-center justify-center bg-black/30 text-white"><ImagePlus size={16} /></span>}
            </button>
            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{ev.title}</span><span className="text-[11px] text-[#626a63]">{new Date(ev.date_start + 'T12:00').toLocaleDateString('pt-BR')} · {ev.location}</span></span>
            <button onClick={() => linkFoto(ev)} className="chip">Link</button>
            <button onClick={() => alternar(ev)} className="chip">{ev.active ? 'Visível' : 'Oculto'}</button>
          </li>
        ))}
      </ul>
    </AdminLayout>
  )
}
