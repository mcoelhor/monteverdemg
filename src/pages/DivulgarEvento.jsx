import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarPlus, Check, Loader2 } from 'lucide-react'
import { Layout } from '../components/Layout/Layout'
import { BotaoGoogle } from '../components/BotaoGoogle'
import { useConta } from '../lib/conta'
import { supabase } from '../lib/supabase'

const CATS = [['cultura', 'Cultura'], ['musica', 'Música'], ['gastronomia', 'Gastronomia'], ['festival', 'Festival'], ['feiras', 'Feira'], ['turismo', 'Passeio / turismo']]
const VAZIO = { title: '', date_start: '', date_end: '', time_start: '', location: '', category: 'cultura', description: '', link: '', contato: '', business_id: '', site_url: '' }

/** Quem tem conta divulga um evento. Dono verificado publica na hora; os outros passam pela conferência do guia. */
export function DivulgarEvento() {
  const { carregando, user } = useConta()
  const [f, setF] = useState(VAZIO)
  const [meus, setMeus] = useState([])
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [feito, setFeito] = useState(null)
  const set = k => e => setF(v => ({ ...v, [k]: e.target.value }))

  useEffect(() => {
    if (!user) return
    supabase.from('business_owners').select('business_id, businesses(name)').eq('user_id', user.id)
      .then(({ data }) => { setMeus(data || []); if (data?.length === 1) setF(v => ({ ...v, business_id: data[0].business_id })) })
  }, [user])

  async function enviar(e) {
    e.preventDefault()
    setErro(''); setEnviando(true)
    const { data, error } = await supabase.functions.invoke('enviar-evento', { body: f })
    setEnviando(false)
    if (error) {
      let msg = 'Não deu certo. Tente de novo.'
      try { msg = (await error.context.json()).erro || msg } catch { /* sem corpo */ }
      return setErro(msg)
    }
    setFeito(data)
  }

  const campo = 'mt-1.5 w-full rounded-2xl border border-[var(--borda)] bg-white px-4 py-3.5 text-[16px]'
  const rot = 'block text-[15px] font-semibold'
  const hoje = new Date().toISOString().slice(0, 10)

  let conteudo
  if (carregando) conteudo = <div className="esqueleto h-40 rounded-[var(--raio)]" />
  else if (!user) conteudo = (
    <section className="rounded-[18px] border border-[var(--borda)] bg-[var(--papel)] p-5">
      <h2 className="serifa text-[24px] font-semibold leading-tight">Entre para divulgar</h2>
      <p className="mt-2 text-[16px] leading-relaxed text-[var(--leve)]">Show, feira, festa, oficina ou promoção especial em Monte Verde? Entre com sua conta e mande o evento para a agenda do guia. É grátis.</p>
      <div className="mt-5"><BotaoGoogle volta="/eventos/novo" texto="Entrar com Google" /></div>
      <p className="mt-4 text-[14px] text-[var(--leve)]">Tem negócio no guia e entra com e-mail? <Link to="/meu-negocio" className="font-semibold text-[var(--musgo)] underline">Entre por aqui</Link> e depois volte nesta página.</p>
    </section>
  )
  else if (feito) conteudo = (
    <section className="rounded-[18px] bg-[var(--papel)] p-5">
      <Check size={28} className="text-[var(--musgo)]" />
      <h2 className="serifa mt-2 text-[24px] font-semibold">{feito.publicado ? 'Evento publicado!' : 'Recebemos seu evento'}</h2>
      <p className="mt-2 text-[16px] leading-relaxed text-[var(--leve)]">{feito.publicado ? 'Ele já aparece na agenda do guia. Mandamos um e-mail de confirmação.' : 'Vamos conferir e você recebe um e-mail quando ele entrar na agenda, normalmente no mesmo dia.'}</p>
      <div className="mt-5 flex gap-2">
        <Link to="/eventos" className="botao botao-pri flex-1">Ver a agenda</Link>
        <button onClick={() => { setFeito(null); setF({ ...VAZIO, business_id: f.business_id }) }} className="botao botao-sec flex-1">Divulgar outro</button>
      </div>
    </section>
  )
  else conteudo = (
    <form onSubmit={enviar} className="space-y-4">
      <p className="rounded-2xl bg-[var(--papel)] p-4 text-[15px] leading-relaxed">
        {meus.length ? <>Como dono verificado, <b>seu evento entra na agenda na hora</b>.</> : <>O guia confere antes de publicar, normalmente no mesmo dia. Donos verificados de um lugar do guia publicam na hora.</>}
      </p>
      <label className={rot}>Nome do evento<input required maxLength={120} className={campo} value={f.title} onChange={set('title')} placeholder="Ex.: Noite do fondue com música ao vivo" /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className={rot}>Data<input required type="date" min={hoje} className={campo} value={f.date_start} onChange={set('date_start')} /></label>
        <label className={rot}>Até (opcional)<input type="date" min={f.date_start || hoje} className={campo} value={f.date_end} onChange={set('date_end')} /></label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className={rot}>Horário<input maxLength={40} className={campo} value={f.time_start} onChange={set('time_start')} placeholder="Ex.: 19h" /></label>
        <label className={rot}>Tipo<select className={campo} value={f.category} onChange={set('category')}>{CATS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
      </div>
      {meus.length > 1 && (
        <label className={rot}>De qual lugar<select className={campo} value={f.business_id} onChange={set('business_id')}><option value="">Nenhum</option>{meus.map(m => <option key={m.business_id} value={m.business_id}>{m.businesses?.name}</option>)}</select></label>
      )}
      <label className={rot}>Local<input required maxLength={160} className={campo} value={f.location} onChange={set('location')} placeholder={meus.length === 1 ? meus[0].businesses?.name : 'Ex.: Avenida Monte Verde, 1000'} /></label>
      <label className={rot}>Descrição<textarea maxLength={600} rows={4} className={campo} value={f.description} onChange={set('description')} placeholder="O que vai ter, preço ou se é grátis, se precisa reservar." /></label>
      <label className={rot}>Link de ingresso ou do evento (opcional)<input type="url" maxLength={300} className={campo} value={f.link} onChange={set('link')} placeholder="https://" /></label>
      <label className={rot}>WhatsApp para informações (opcional)<input maxLength={120} className={campo} value={f.contato} onChange={set('contato')} placeholder="(35) 9 9999-9999" /></label>
      <input tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={f.site_url} onChange={set('site_url')} />
      {erro && <p className="rounded-2xl bg-[var(--sos-fundo)] p-3 text-[15px] font-semibold text-[var(--sos)]" role="alert">{erro}</p>}
      <button disabled={enviando} className="botao botao-pri h-14 w-full text-[17px]">{enviando ? <Loader2 size={18} className="animate-spin" /> : <><CalendarPlus size={18} />{meus.length ? 'Publicar evento' : 'Enviar para a agenda'}</>}</button>
    </form>
  )

  return (
    <Layout title="Divulgar evento" subtitle="Agenda de Monte Verde" showBack>
      <div className="px-5 pb-12 pt-2">{conteudo}</div>
    </Layout>
  )
}
