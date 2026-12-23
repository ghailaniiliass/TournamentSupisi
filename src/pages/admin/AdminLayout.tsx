import { ChartNoAxesColumn, History, LogOut, Settings, Shuffle, UsersRound } from 'lucide-react'
import { Suspense, useEffect, useRef } from 'react'
import { Navigate, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Button, Loading } from '../../components/ui'
import { useAuth } from '../../hooks/useAuth'
import { supabase } from '../../lib/api'

const links = [
  { to: '/admin', label: 'Tableau de bord', icon: ChartNoAxesColumn, end: true },
  { to: '/admin/joueurs', label: 'Joueurs', icon: UsersRound },
  { to: '/admin/tirage', label: 'Tirage', icon: Shuffle },
  { to: '/admin/historique', label: 'Historique', icon: History },
  { to: '/admin/parametres', label: 'Paramètres', icon: Settings },
]
const signOut = () => supabase.auth.signOut({ scope: 'local' })

export default function AdminLayout() {
  const { status, email } = useAuth()
  const { pathname } = useLocation()
  const nav = useRef<HTMLElement>(null)
  // Phones: keep the current section visible in the scrollable tab bar.
  useEffect(() => {
    const bar = nav.current
    const active = bar?.querySelector<HTMLElement>('[aria-current=page]')
    if (bar && active) bar.scrollTo({ left: active.offsetLeft - (bar.clientWidth - active.offsetWidth) / 2 })
  }, [pathname, status])
  if (status === 'loading') return <Loading label="Vérification de l’accès…" />
  if (status === 'guest') return <Navigate to="/admin/connexion" replace />
  if (status !== 'admin') {
    return (
      <div className="shell grid justify-items-center gap-5 py-28 text-center">
        <h1 className="text-5xl">{status === 'error' ? 'Vérification impossible' : 'Accès refusé'}</h1>
        <p className="max-w-md text-mist">
          {status === 'error'
            ? 'Vos droits n’ont pas pu être vérifiés. Contrôlez votre connexion, puis rechargez la page.'
            : `Le compte ${email} n’a pas les droits d’administration.`}
        </p>
        <div className="flex gap-3">
          {status === 'error' && <Button look="lime" onClick={() => location.reload()}>Recharger</Button>}
          <Button onClick={signOut}>Se déconnecter</Button>
        </div>
      </div>
    )
  }
  return (
    <div className="shell grid gap-8 py-8 print:block print:w-full print:p-0 lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:gap-12 lg:py-12">
      <aside className="no-print min-w-0 lg:sticky lg:top-28 lg:self-start">
        <nav ref={nav} aria-label="Administration" className="relative -mx-5 flex gap-1 overflow-x-auto px-5 pb-2 lg:mx-0 lg:grid lg:p-0">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to} to={to} end={end}
              className={({ isActive }) =>
                `flex min-h-11 shrink-0 items-center gap-3 rounded-[9px] px-3.5 font-semibold transition-colors ${isActive ? 'bg-lime text-night' : 'text-mist hover:bg-white/8 hover:text-white'}`
              }
            >
              <Icon className="size-5" aria-hidden /> {label}
            </NavLink>
          ))}
          <button type="button" onClick={signOut} className="flex min-h-11 shrink-0 items-center gap-3 rounded-[9px] px-3.5 font-semibold text-mist hover:bg-white/8 hover:text-white lg:mt-4">
            <LogOut className="size-5" aria-hidden /> Se déconnecter
          </button>
        </nav>
        <p className="mt-4 hidden px-3.5 text-sm break-words text-mist lg:block">{email}</p>
      </aside>
      <div className="min-w-0">
        <Suspense fallback={<Loading />}>
          <Outlet />
        </Suspense>
      </div>
    </div>
  )
}
