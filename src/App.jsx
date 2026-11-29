import { BrowserRouter, HashRouter, MemoryRouter, Routes, Route, useLocation, useNavigationType, useNavigate } from 'react-router-dom'
import { useEffect, useLayoutEffect, lazy, Suspense } from 'react'
import { Home } from './pages/Home'
import { Sos } from './pages/Sos'
import { Categories } from './pages/Categories'
import { BusinessList } from './pages/BusinessList'
import { BusinessDetail } from './pages/BusinessDetail'
import { Events, EventDetail } from './pages/Events'
import { Favorites } from './pages/Favorites'
import { More } from './pages/More'
import { Anuncie, AnuncieObrigado } from './pages/Anuncie'
import { Roteiro } from './pages/Roteiro'
import { Creditos } from './pages/Creditos'
import { Uteis } from './pages/Uteis'
import { Ofertas } from './pages/Ofertas'
import { ComoChegar } from './pages/ComoChegar'
import { Epoca } from './pages/Epoca'
import { Trilhas, TrilhaDetalhe } from './pages/Trilhas'
import { BaixarApp } from './pages/BaixarApp'
import { TotemConfigurar } from './pages/TotemConfigurar'
import { Parceiro } from './pages/Parceiro'
import { APP_TOTEM, localSalvo } from './lib/totemApp'
import { Sobre } from './pages/Sobre'
import { TermosUso, TermosAnunciante } from './pages/Termos'
import { Privacidade } from './pages/Privacidade'
import { Cookies } from './components/Cookies'
import { pagina } from './lib/marketing'
import { NaoEncontrada } from './pages/NaoEncontrada'
import { AdminLogin } from './admin/AdminLogin'
const MapPage = lazy(() => import('./pages/MapPage').then(m => ({ default: m.MapPage })))
const AdminDashboard = lazy(() => import('./admin/AdminDashboard').then(m => ({ default: m.AdminDashboard })))
const AdminLeads = lazy(() => import('./admin/AdminLeads').then(m => ({ default: m.AdminLeads })))
const AdminBuscas = lazy(() => import('./admin/AdminBuscas').then(m => ({ default: m.AdminBuscas })))
const AdminBusinesses = lazy(() => import('./admin/AdminBusinesses').then(m => ({ default: m.AdminBusinesses })))
const AdminPagamentos = lazy(() => import('./admin/AdminPagamentos').then(m => ({ default: m.AdminPagamentos })))
const AdminReivindicacoes = lazy(() => import('./admin/AdminReivindicacoes').then(m => ({ default: m.AdminReivindicacoes })))
const Conta = lazy(() => import('./pages/Conta').then(m => ({ default: m.Conta })))
const MeuNegocio = lazy(() => import('./pages/MeuNegocio').then(m => ({ default: m.MeuNegocio })))
const AdminAvisos = lazy(() => import('./admin/AdminAvisos').then(m => ({ default: m.AdminAvisos })))
// Prévia publicada como página única (sem servidor): rotas pelo # do endereço
// Em visualizadores sem endereço web (ex.: prévia de HTML do app do Claude, origem "null"), navega só na memória.
const semEndereco = typeof window !== 'undefined' && (window.location.origin === 'null' || !/^https?:|^file:/.test(window.location.protocol))
const Roteador = import.meta.env.VITE_PREVIA ? (semEndereco ? MemoryRouter : HashRouter) : BrowserRouter
const Concierge = lazy(() => import('./pages/Concierge').then(m => ({ default: m.Concierge })))
const Totem = lazy(() => import('./pages/Totem').then(m => ({ default: m.Totem })))
const AdminConfig = lazy(() => import('./admin/AdminConfig').then(m => ({ default: m.AdminConfig })))
const DivulgarEvento = lazy(() => import('./pages/DivulgarEvento').then(m => ({ default: m.DivulgarEvento })))
const DecidirDono = lazy(() => import('./pages/DecidirDono').then(m => ({ default: m.DecidirDono })))
const AdminEvents = lazy(() => import('./admin/AdminEvents').then(m => ({ default: m.AdminEvents })))
import { useAdmin } from './admin/useAdmin'
import { registrarVisita, registrarPagina } from './lib/track'

function AdminGuard({ children }) {
  const { carregando, user, admin } = useAdmin()
  if (carregando) return <div className="p-6"><div className="esqueleto h-40 rounded-2xl" /></div>
  if (!admin) return <AdminLogin user={user} />
  return children
}

// Rolagem: ao voltar, devolve a posição onde a pessoa estava; em página nova, vai ao topo.
const POSICOES = new Map()
function Rolagem() {
  const { pathname, search, hash, key } = useLocation()
  const tipo = useNavigationType()
  useLayoutEffect(() => {
    // Um evento de rolagem pode chegar depois que a página já trocou (o documento encolhe e
    // scrollY vira 0): só grava quando o endereço da janela ainda é o desta página.
    const caminho = pathname + search
    const guarda = () => { if (window.location.pathname + window.location.search === caminho) POSICOES.set(key, window.scrollY) }
    window.addEventListener('scroll', guarda, { passive: true })
    return () => window.removeEventListener('scroll', guarda)
  }, [key, pathname, search])
  useEffect(() => { pagina(pathname + search) }, [pathname, search])
  useEffect(() => {
    if (hash) return
    if (tipo === 'POP' && POSICOES.has(key)) {
      const y = POSICOES.get(key)
      // espera a lista pintar antes de rolar
      let n = 0
      const tenta = () => { window.scrollTo(0, y); if (window.scrollY < y - 4 && n++ < 30) setTimeout(tenta, 30) }
      requestAnimationFrame(tenta)
    } else window.scrollTo(0, 0)
  }, [key, hash, tipo])
  return null
}

/** Conta as páginas vistas (anônimo), para o painel saber o que o público mais usa. */
function PaginaVista() {
  const { pathname } = useLocation()
  useEffect(() => { if (!APP_TOTEM) registrarPagina(pathname) }, [pathname])
  return null
}

/** App do totem: qualquer endereço que não seja do totem leva ao totem (ou à escolha do lugar, na 1ª vez). */
function TotemBoot() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    if (!APP_TOTEM || pathname.startsWith('/totem')) return
    const local = localSalvo()
    navigate(local !== '' || localStorage.getItem('mv-totem-local') === '' ? `/totem?local=${encodeURIComponent(local)}` : '/totem/configurar', { replace: true })
  }, [pathname, navigate])
  return null
}

export default function App() {
  useEffect(() => { if (!APP_TOTEM) registrarVisita() }, [])
  return (
    <Roteador>
      <Rolagem />
      <PaginaVista />
      <TotemBoot />
      <Suspense fallback={<div className="p-6"><div className="esqueleto h-40 rounded-2xl" /></div>}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/sos" element={<Sos />} />
        <Route path="/categorias" element={<Categories />} />
        <Route path="/categoria/:category" element={<BusinessList />} />
        <Route path="/categoria/:category/:subcategory" element={<BusinessList />} />
        <Route path="/busca" element={<BusinessList />} />
        <Route path="/estabelecimento/:slug" element={<BusinessDetail />} />
        <Route path="/mapa" element={<MapPage />} />
        <Route path="/eventos" element={<Events />} />
        <Route path="/evento/:id" element={<EventDetail />} />
        <Route path="/favoritos" element={<Favorites />} />
        <Route path="/conta" element={<Conta />} />
        <Route path="/mais" element={<More />} />
        <Route path="/anuncie" element={<Anuncie />} />
        <Route path="/anuncie/obrigado" element={<AnuncieObrigado />} />
        <Route path="/roteiro" element={<Roteiro />} />
        <Route path="/concierge" element={<Concierge />} />
        <Route path="/totem" element={<Totem />} />
        <Route path="/creditos" element={<Creditos />} />
        <Route path="/uteis" element={<Uteis />} />
        <Route path="/ofertas" element={<Ofertas />} />
        <Route path="/como-chegar" element={<ComoChegar />} />
        <Route path="/epoca" element={<Epoca />} />
        <Route path="/trilhas" element={<Trilhas />} />
        <Route path="/app" element={<BaixarApp />} />
        <Route path="/totem/configurar" element={<TotemConfigurar />} />
        <Route path="/parceiro/:slug" element={<Parceiro />} />
        <Route path="/sobre" element={<Sobre />} />
        <Route path="/termos" element={<TermosUso />} />
        <Route path="/termos-anunciante" element={<TermosAnunciante />} />
        <Route path="/trilhas/:slug" element={<TrilhaDetalhe />} />
        <Route path="/privacidade" element={<Privacidade />} />
        <Route path="/bastidores-mv" element={<AdminGuard><AdminDashboard /></AdminGuard>} />
        <Route path="/bastidores-mv/avisos" element={<AdminGuard><AdminAvisos /></AdminGuard>} />
        <Route path="/bastidores-mv/donos" element={<AdminGuard><AdminReivindicacoes /></AdminGuard>} />
        <Route path="/meu-negocio" element={<MeuNegocio />} />
        <Route path="/decidir-dono" element={<DecidirDono />} />
        <Route path="/eventos/novo" element={<DivulgarEvento />} />
        <Route path="/bastidores-mv/pagamentos" element={<AdminGuard><AdminPagamentos /></AdminGuard>} />
        <Route path="/bastidores-mv/leads" element={<AdminGuard><AdminLeads /></AdminGuard>} />
        <Route path="/bastidores-mv/buscas" element={<AdminGuard><AdminBuscas /></AdminGuard>} />
        <Route path="/bastidores-mv/empresas" element={<AdminGuard><AdminBusinesses /></AdminGuard>} />
        <Route path="/bastidores-mv/eventos" element={<AdminGuard><AdminEvents /></AdminGuard>} />
        <Route path="/bastidores-mv/config" element={<AdminGuard><AdminConfig /></AdminGuard>} />
        <Route path="*" element={<NaoEncontrada />} />
      </Routes>
      </Suspense>
      <Cookies />
    </Roteador>
  )
}
