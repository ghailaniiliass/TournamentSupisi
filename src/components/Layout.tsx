import { AnimatePresence, motion } from 'framer-motion'
import { LockKeyhole, Menu, X } from 'lucide-react'
import { Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Football } from './Football'
import { Loading } from './ui'

export const Brand = () => (
  <Link to="/" className="flex items-center gap-3 font-display text-[1.45rem] leading-none font-extrabold uppercase">
    <Football size={34} />
    <span>
      SUP ISI <span className="text-lime">Football Cup</span>
    </span>
  </Link>
)

const links = [
  ['/', 'Accueil'],
  ['/inscription', 'Inscription'],
  ['/equipes', 'Les équipes'],
] as const

export function Layout() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => {
    setOpen(false)
    window.scrollTo(0, 0)
  }, [pathname])

  const nav = (className: string) =>
    links.map(([to, label]) => (
      <NavLink key={to} to={to} end className={({ isActive }) => `${className} ${isActive ? 'text-lime' : 'text-white hover:text-lime'}`}>
        {label}
      </NavLink>
    ))

  return (
    <div className="flex min-h-dvh flex-col print:block print:min-h-0">
      <a href="#contenu" className="no-print btn btn-lime fixed top-2 left-2 z-50 -translate-y-24 focus:translate-y-0">Aller au contenu</a>
      <header className="no-print sticky top-0 z-40 border-b border-white/10 bg-night/85 backdrop-blur-lg">
        <div className="shell flex h-18 items-center justify-between">
          <Brand />
          <nav aria-label="Navigation principale" className="hidden items-center gap-8 font-semibold md:flex">
            {nav('py-3 transition-colors')}
          </nav>
          <button
            type="button"
            className="-mr-2.5 grid size-11 place-items-center md:hidden"
            aria-expanded={open}
            aria-label={open ? 'Fermer le menu' : 'Ouvrir le menu'}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
        <AnimatePresence>
          {open && (
            <motion.nav
              aria-label="Navigation mobile"
              initial={{ height: 0 }}
              animate={{ height: 'auto' }}
              exit={{ height: 0 }}
              className="overflow-hidden md:hidden"
            >
              <div className="shell grid border-t border-white/10 py-3 font-display text-3xl font-bold uppercase">{nav('py-3')}</div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>
      <main id="contenu" className="flex-1">
        <Suspense fallback={<Loading />}>
          <Outlet />
        </Suspense>
      </main>
      <footer className="no-print border-t border-white/10 bg-[#05070c]">
        <div className="shell flex flex-col gap-6 py-10 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-display text-2xl font-bold">© SUP ISI FOOTBALL CUP</p>
            <p className="mt-1 text-mist">Institut Supérieur d’Ingénierie Informatique</p>
          </div>
          <Link to="/admin" className="flex items-center gap-2 py-2 text-mist hover:text-white">
            <LockKeyhole className="size-4" aria-hidden /> Espace administrateur
          </Link>
        </div>
      </footer>
    </div>
  )
}
