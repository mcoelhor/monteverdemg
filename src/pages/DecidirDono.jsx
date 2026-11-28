import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Check, X } from 'lucide-react'
import { Layout } from '../components/Layout/Layout'
import { supabase } from '../lib/supabase'

/** Aberta pelos botões "Aprovar" / "Recusar" do e-mail do admin. Mostra o pedido e só decide ao confirmar. */
export function DecidirDono() {
  const [q] = useSearchParams()
  const corpo = { id: q.get('id'), a: q.get('a'), e: q.get('e'), t: q.get('t') }
  const aprovar = corpo.a === 'aprovar'
  const [pedido, setPedido] = useState(null)
  const [erro, setErro] = useState('')
  const [feito, setFeito] = useState(null)
  const [enviando, setEnviando] = useState(false)

  const chamar = async (extra) => {
    const { data, error } = await supabase.functions.invoke('decidir-por-link', { body: { ...corpo, ...extra } })
    if (error) {
      let msg = 'Não deu certo. Tente pelo painel.'
      try { msg = (await error.context.json()).erro || msg } catch { /* sem corpo */ }
      throw new Error(msg)
    }
    return data
  }

  useEffect(() => { chamar({}).then(setPedido).catch(e => setErro(e.message)) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const confirmar = async () => {
    setEnviando(true)
    try { setFeito(await chamar({ confirmar: true })) } catch (e) { setErro(e.message) } finally { setEnviando(false) }
  }

  return (
    <Layout title={aprovar ? 'Aprovar dono' : 'Recusar pedido'}>
      <div className="px-5 pb-10">
        {erro && <p className="rounded-2xl bg-[var(--papel)] p-4 text-[16px]">{erro} <Link to="/bastidores-mv/donos" className="font-bold text-[var(--musgo)] underline">Abrir o painel</Link></p>}
        {!erro && !pedido && <p className="text-[var(--leve)]">Carregando o pedido…</p>}
        {pedido && !feito && (
          <>
            <h2 className="text-[26px] font-bold tracking-[-0.02em]">{pedido.negocio}</h2>
            <p className="mt-2 text-[16px] leading-relaxed text-[var(--leve)]">{pedido.nome} · {pedido.email}{pedido.cnpj ? ` · CNPJ ${pedido.cnpj}` : ''}</p>
            {pedido.status !== 'pendente'
              ? <p className="mt-6 rounded-2xl bg-[var(--papel)] p-4">Este pedido já foi decidido ({pedido.status}).</p>
              : <>
                  <p className="mt-6 text-[17px]">{aprovar ? 'Liberar a página para esta pessoa editar? Ela recebe um e-mail avisando.' : 'Recusar este pedido? A pessoa recebe um e-mail avisando.'}</p>
                  <button onClick={confirmar} disabled={enviando} className={`mt-5 inline-flex h-14 items-center gap-2 rounded-full px-7 text-[17px] font-bold disabled:opacity-60 ${aprovar ? 'bg-[var(--musgo)] text-white' : 'bg-[var(--papel)]'}`}>
                    {aprovar ? <Check size={20} /> : <X size={20} />}{enviando ? 'Enviando…' : aprovar ? 'Confirmar aprovação' : 'Confirmar recusa'}
                  </button>
                </>}
          </>
        )}
        {feito && <p className="rounded-2xl bg-[var(--papel)] p-4 text-[17px]">{aprovar ? `Pronto! ${pedido.negocio} liberado. ${feito.convite ? 'Mandamos um convite para criar a senha.' : 'O dono já recebeu o e-mail.'}` : 'Pedido recusado e a pessoa foi avisada por e-mail.'}</p>}
      </div>
    </Layout>
  )
}
