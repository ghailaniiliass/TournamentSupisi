import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { ArrowRight, CalendarDays, MapPin, Megaphone, UsersRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Football } from '../components/Football'
import { AnimatedNumber } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { api } from '../lib/api'
import { formatLongDate, formatTime } from '../lib/format'

const rise = (delay: number) => ({
  initial: { opacity: 0, y: 26 },
  animate: { opacity: 1, y: 0 },
  transition: { delay, duration: 0.65, ease: [0.2, 0.8, 0.2, 1] as const },
})

function useBallSize() {
  const get = () => (window.innerWidth < 640 ? 132 : window.innerWidth < 1024 ? 230 : Math.min(400, window.innerHeight * 0.48))
  const [size, setSize] = useState(get)
  useEffect(() => {
    const f = () => setSize(get())
    window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])
  return size
}

export default function Home() {
  const { data: info, error } = useAsync(api.info, 20_000)
  const still = useReducedMotion()
  const { scrollY } = useScroll()
  const drift = useTransform(scrollY, [0, 800], [0, still ? 0 : 130])
  const size = useBallSize()
  const closed = info && !info.registrations_open

  return (
    <>
      <section className="relative isolate flex min-h-[min(50rem,calc(100dvh-4.5rem))] items-end overflow-hidden">
        <motion.div style={{ y: drift }} className="absolute inset-0 -z-10">
          <img src="/images/stadium.jpg" alt="" fetchPriority="high" className="h-full w-full object-cover object-[72%_50%]" />
          <div className="absolute inset-0 bg-linear-to-t from-night via-night/10 to-night/30" />
        </motion.div>

        <motion.div
          aria-hidden
          className="absolute top-6 right-5 sm:top-14 sm:right-[6%] lg:top-[14%]"
          initial={still ? false : { x: 420, y: -160, opacity: 0 }}
          animate={{ x: 0, y: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 42, damping: 11, delay: 0.25 }}
        >
          <motion.div animate={still ? {} : { y: [0, -16, 0] }} transition={{ repeat: Infinity, duration: 5, ease: 'easeInOut' }}>
            <Football size={size} />
          </motion.div>
        </motion.div>

        <div className="shell relative pt-40 pb-12 sm:pt-56 lg:pb-16">
          <motion.h1 {...rise(0.05)} className="text-[clamp(3.9rem,12.5vw,10rem)] leading-[0.82] italic">
            SUP ISI
            <br />
            <span className="text-lime">Football Cup</span>
          </motion.h1>
          <motion.p {...rise(0.18)} className="mt-6 max-w-xl text-xl text-white sm:text-2xl">
            Le tournoi de football officiel des étudiants SUP ISI.
          </motion.p>
          <motion.div {...rise(0.3)} className="mt-8 flex flex-col gap-7 sm:flex-row sm:items-center sm:gap-10">
            {closed ? (
              <div className="glass max-w-md p-5">
                <p className="font-semibold">Les inscriptions au tournoi sont actuellement fermées.</p>
                <Link to="/equipes" className="mt-2 inline-flex items-center gap-2 py-1 font-semibold text-lime">
                  Voir les équipes <ArrowRight className="size-5" aria-hidden />
                </Link>
              </div>
            ) : (
              <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.98 }}>
                <Link to="/inscription" className="btn btn-lime btn-big sweep w-full sm:w-auto">
                  S’inscrire au tournoi <ArrowRight className="size-6" aria-hidden />
                </Link>
              </motion.div>
            )}
            <p className="flex items-center gap-4" aria-live="polite">
              <span className="font-display text-7xl leading-none font-extrabold">
                {info ? <AnimatedNumber value={info.player_count} /> : '–'}
              </span>
              <span className="leading-tight text-white">
                {info?.player_count === 1 ? 'joueur' : 'joueurs'}
                <br />
                {info?.player_count === 1 ? 'inscrit' : 'inscrits'}
              </span>
            </p>
          </motion.div>
          {error && <p role="alert" className="mt-4 text-[#ffc9c5]">{error}</p>}
        </div>
      </section>

      <section className="shell grid gap-12 py-20 lg:grid-cols-[1fr_1.15fr] lg:gap-20">
        <div>
          <h2 className="text-5xl sm:text-6xl">Le tournoi</h2>
          <dl className="mt-8">
            {[
              {
                icon: CalendarDays,
                label: 'Date',
                value: info?.starts_at ? `${formatLongDate(info.starts_at)}, ${formatTime(info.starts_at)}` : 'Bientôt annoncée',
              },
              { icon: MapPin, label: 'Lieu', value: info?.location ?? 'Bientôt annoncé' },
              { icon: UsersRound, label: 'Format', value: 'Équipes de 5 joueurs' },
            ].map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex items-center gap-5 border-t border-white/12 py-5">
                <Icon className="size-7 shrink-0 text-lime" aria-hidden />
                <div>
                  <dt className="text-base text-mist">{label}</dt>
                  <dd className="text-xl font-semibold first-letter:uppercase">{value}</dd>
                </div>
              </div>
            ))}
          </dl>
          {info?.announcement && (
            <div className="glass flex gap-4 p-5">
              <Megaphone className="mt-1 size-6 shrink-0 text-lime" aria-hidden />
              <p className="whitespace-pre-line">{info.announcement}</p>
            </div>
          )}
        </div>
        <Pitch published={info?.draw_published} />
      </section>
    </>
  )
}

/** How it works, laid out along the halves of a pitch. */
function Pitch({ published }: { published?: boolean }) {
  const steps = [
    ['Inscrivez-vous', 'Votre nom complet et votre groupe suffisent. Chaque joueur s’inscrit individuellement.'],
    ['Le tirage au sort', 'Les joueurs inscrits sont mélangés au hasard en équipes de 5.'],
    ['Découvrez votre équipe', published ? 'Les équipes sont publiées : retrouvez vos coéquipiers.' : 'Les équipes seront publiées ici après le tirage.'],
  ]
  return (
    <div className="relative overflow-hidden rounded-[14px] border-2 border-white/25 bg-[repeating-linear-gradient(180deg,#0f2412_0_72px,#12290f_72px_144px)] p-7 sm:p-10">
      <svg aria-hidden className="absolute inset-0 h-full w-full" fill="none" stroke="rgb(255 255 255 / .2)" strokeWidth="2">
        <motion.circle cx="100%" cy="50%" r="92" initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} transition={{ duration: 1.4, delay: 0.3 }} viewport={{ once: true }} />
      </svg>
      <ol className="relative grid gap-9">
        {steps.map(([title, text], i) => (
          <motion.li
            key={title}
            initial={{ opacity: 0, x: 24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ delay: i * 0.12, duration: 0.5 }}
            className="grid grid-cols-[3.2rem_1fr] sm:grid-cols-[4.5rem_1fr]"
          >
            <span aria-hidden className="font-display text-6xl leading-[0.8] font-extrabold text-lime sm:text-7xl">{i + 1}</span>
            <div>
              <h3 className="text-3xl">{title}</h3>
              <p className="mt-2 max-w-sm text-[#d5e0d3]">{text}</p>
            </div>
          </motion.li>
        ))}
      </ol>
      {published && (
        <Link to="/equipes" className="btn btn-lime relative mt-9">
          Voir les équipes <ArrowRight className="size-5" aria-hidden />
        </Link>
      )}
    </div>
  )
}
