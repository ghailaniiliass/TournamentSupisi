import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AnimatedNumber, LoadError, Loading } from '../../components/ui'
import { useAsync } from '../../hooks/useAsync'
import { api } from '../../lib/api'
import type { Stats } from '../../lib/types'

export default function Dashboard() {
  const { data: s, error, reload } = useAsync(api.stats, 20_000)
  if (!s) return error ? <LoadError message={error} onRetry={reload} /> : <Loading />
  const groups = [
    { id: 'G1', n: s.g1, color: 'var(--color-g1)' },
    { id: 'G2', n: s.g2, color: 'var(--color-g2)' },
    { id: 'G3', n: s.g3, color: 'var(--color-g3)' },
  ]
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-5xl">Tableau de bord</h1>
        <Link to="/admin/parametres" className="flex items-center gap-2.5 py-2 font-semibold hover:text-lime">
          <span className={`size-2.5 rounded-full ${s.registrations_open ? 'bg-lime' : 'bg-danger'}`} aria-hidden />
          Inscriptions {s.registrations_open ? 'ouvertes' : 'fermées'}
        </Link>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <section className="glass flex flex-col justify-between gap-6 p-6">
          <div className="flex items-end gap-4">
            <span className="font-display text-9xl leading-[0.78] font-extrabold text-lime"><AnimatedNumber value={s.total} /></span>
            <h2 className="pb-0.5 font-sans text-lg leading-tight font-semibold normal-case">Joueurs<br />inscrits</h2>
          </div>
          <div>
            <div className="flex h-3 gap-1 overflow-hidden rounded-full bg-white/10" aria-hidden>
              {groups.map((g) => g.n > 0 && (
                <motion.div key={g.id} initial={{ flexGrow: 0 }} animate={{ flexGrow: g.n }} transition={{ duration: 0.8 }} style={{ background: g.color, flexBasis: 0 }} />
              ))}
            </div>
            <dl className="mt-5 grid grid-cols-3 gap-3">
              {groups.map((g) => (
                <div key={g.id}>
                  <dt className="font-semibold" style={{ color: g.color }}>Joueurs {g.id}</dt>
                  <dd className="font-display text-4xl font-bold">
                    <AnimatedNumber value={g.n} />
                    <span className="ml-2 font-sans text-base font-normal text-mist">{s.total ? Math.round((g.n / s.total) * 100) : 0} %</span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
        <section className="glass grid grid-cols-2">
          {[
            ['Équipes générées', s.teams],
            ['Joueurs non affectés', s.unassigned],
          ].map(([label, n], i) => (
            <div key={label} className={`p-5 sm:p-6 ${i ? 'border-l border-white/10' : ''}`}>
              <h2 className="min-h-[2.6em] font-sans text-lg leading-tight font-semibold normal-case">{label}</h2>
              <p className="mt-3 font-display text-7xl leading-none font-extrabold"><AnimatedNumber value={Number(n)} /></p>
            </div>
          ))}
          <div className="col-span-2 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 p-6">
            <p className="text-mist">
              {s.draw_number ? `Tirage n° ${s.draw_number}, ${s.draw_status === 'published' ? 'publié' : 'non publié'}` : 'Aucun tirage confirmé'}
            </p>
            <Link to="/admin/tirage" className="btn btn-lime">Aller au tirage <ArrowRight className="size-5" aria-hidden /></Link>
          </div>
        </section>
      </div>
      <Daily daily={s.daily} />
    </div>
  )
}

function Daily({ daily }: { daily: Stats['daily'] }) {
  const max = Math.max(1, ...daily.map((d) => d.count))
  const day = (iso: string) => iso.slice(8) + '/' + iso.slice(5, 7)
  return (
    <section className="glass p-6">
      <h2 className="font-sans text-lg font-semibold normal-case">Inscriptions des 14 derniers jours</h2>
      <ol className="mt-6 flex h-52 items-stretch gap-1.5 sm:gap-3">
        {daily.map((d, i) => (
          <li key={d.day} className="flex min-w-0 flex-1 flex-col items-center gap-2" aria-label={`${day(d.day)} : ${d.count}`}>
            <div className="flex w-full flex-1 flex-col items-center justify-end border-b border-white/20">
              {d.count > 0 && <span className="text-sm font-semibold">{d.count}</span>}
              <motion.div
                className="w-full max-w-10 rounded-t-[4px] bg-lime"
                initial={{ height: 0 }} animate={{ height: `${(d.count / max) * 82}%` }} transition={{ delay: i * 0.03, duration: 0.6, ease: 'easeOut' }}
              />
            </div>
            <span className={`text-sm whitespace-nowrap text-mist ${i % 2 ? '' : 'max-sm:hidden'}`}>{day(d.day)}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
