import { useEffect } from 'react'
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom'
import { Heart, Calendar, Store, Settings, ArrowRight, Download, Route, Siren, Image, Car, Leaf, Ticket, Shield, Mountain, Mail, MessageCircle, UserRound } from 'lucide-react'
import { Layout } from '../components/Layout/Layout'
import { LeadForm } from '../components/LeadForm'
import { linkWhatsApp } from '../lib/track'

const WHATSAPP_GUIA = '5535998480456' // (35) 99848-0456 · Monte Verde MG
import { useInstalar } from '../hooks/useInstalar'
import { useSouAdmin } from '../hooks/useSouAdmin'

function Linha({ icon: I, label, onClick, destaque }) {
  return (
    <button onClick={onClick} className={`pressiona flex w-full items-center gap-4 rounded-[var(--raio)] p-4 text-left ${destaque ? 'bg-[var(--musgo)] text-white' : 'bg-[var(--papel)]'}`}>
      <I size={21} className={destaque ? 'text-[var(--broto)]' : 'text-[var(--musgo)]'} />
      <span className="flex-1 text-[17px] font-bold">{label}</span>
      <ArrowRight size={18} className={destaque ? 'text-white/70' : 'text-[var(--leve)]'} />
    </button>
  )
}

export function More() {
  const navigate = useNavigate()
  const { hash } = useLocation()
  const [params] = useSearchParams()
  const lugar = params.get('lugar'), campoErrado = params.get('campo')
  const CAMPOS = { telefone: 'o telefone', horario: 'o horário', endereco: 'o endereço', fechou: 'fechou de vez' }
  const inicial = lugar ? `Lugar: ${lugar}${campoErrado ? ` · corrigir ${CAMPOS[campoErrado] || campoErrado}` : ''}. Informação certa: ` : ''
  const { nativo } = useInstalar()
  const admin = useSouAdmin()
  useEffect(() => { if (hash) setTimeout(() => document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' }), 120) }, [hash])

  return (
    <Layout title="Mais">
      <div className="space-y-2 px-5 pt-2">
        {admin && <Linha icon={Shield} destaque label="Painel de administração" onClick={() => navigate('/bastidores-mv')} />}
        {!nativo && <Linha icon={Download} destaque label="Baixar o app (Android e iPhone)" onClick={() => navigate('/app')} />}
        <Linha icon={UserRound} label="Minha conta (salvar lugares e roteiros)" onClick={() => navigate('/conta')} />
        <Linha icon={Route} label="Meu roteiro" onClick={() => navigate('/roteiro')} />
        <Linha icon={Mountain} label="Sobre Monte Verde (história)" onClick={() => navigate('/sobre')} />
        <Linha icon={Car} label="Como chegar a Monte Verde" onClick={() => navigate('/como-chegar')} />
        <Linha icon={Leaf} label="O que está na época" onClick={() => navigate('/epoca')} />
        <Linha icon={Mountain} label="Trilhas" onClick={() => navigate('/trilhas')} />
        <Linha icon={Ticket} label="Ofertas" onClick={() => navigate('/ofertas')} />
        <Linha icon={Heart} label="Lugares salvos" onClick={() => navigate('/favoritos')} />
        <Linha icon={Calendar} label="Eventos" onClick={() => navigate('/eventos')} />
        <Linha icon={Siren} label="Emergência e contatos úteis" onClick={() => navigate('/sos')} />
        <Linha icon={Store} label="Anuncie seu negócio" onClick={() => navigate('/anuncie')} />
        <Linha icon={Store} label="Meu negócio (área do responsável)" onClick={() => navigate('/meu-negocio')} />
        <Linha icon={Mail} label="Contato · falar com o guia" onClick={() => navigate('/mais#contato')} />
        <Linha icon={Image} label="Créditos das fotos" onClick={() => navigate('/creditos')} />
        <Linha icon={Shield} label="Privacidade" onClick={() => navigate('/privacidade')} />
        <Linha icon={Shield} label="Termos de uso" onClick={() => navigate('/termos')} />
      </div>

      <section id="cadastro" className="px-5 pt-12" style={{ scrollMarginTop: 90 }}>
        <h2 className="titulo">Tem um negócio na vila?</h2>
        <p className="mt-2 text-[16px] leading-relaxed text-[var(--leve)]">Cadastro grátis: entre com seu e-mail, confirme pelo link e cadastre seu negócio com fotos.</p>
        <button onClick={() => navigate('/meu-negocio')} className="botao botao-pri mt-4 w-full">Cadastrar meu negócio</button>
      </section>

      <section id="corrigir" className="px-5 pt-12" style={{ scrollMarginTop: 90 }}>
        <h2 className="titulo">Achou algo errado?</h2>
        <p className="mb-4 mt-2 text-[16px] leading-relaxed text-[var(--leve)]">Telefone que não atende, horário diferente, lugar que fechou: avise que a gente corrige.</p>
        <LeadForm key={inicial} empresa="portal" interesse="correcao" botao="Enviar correção" inicial={inicial} />
      </section>

      <section id="contato" className="px-5 pb-6 pt-12" style={{ scrollMarginTop: 90 }}>
        <h2 className="titulo">Falar com o guia</h2>
        <p className="mb-4 mt-2 text-[16px] leading-relaxed text-[var(--leve)]">Dúvida, sugestão, parceria ou outro assunto: escreva pra gente.</p>
        <a href={linkWhatsApp(WHATSAPP_GUIA, 'Olá! Vim pelo site Monte Verde MG.')} target="_blank" rel="noopener noreferrer" className="botao botao-wa w-full"><MessageCircle size={18} />WhatsApp · (35) 99848-0456</a>
        <a href="mailto:monteverdeapp@gmail.com" className="botao botao-sec mt-2 w-full"><Mail size={18} />monteverdeapp@gmail.com</a>
        <div className="mt-4">
          <LeadForm empresa="portal" interesse="outro" botao="Enviar mensagem" />
        </div>
      </section>
    </Layout>
  )
}
