import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Draw } from '../lib/types'
import { Football } from './Football'
import { Button, TeamCard } from './ui'

/** Full-screen show: the ball mixes the names, then teams come out one by one. */
export function DrawStage({ draw, names, onDone }: { draw?: Draw; names: string[]; onDone: () => void }) {
  const still = useReducedMotion()
  const [mixed, setMixed] = useState(false)
  const [index, setIndex] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const revealing = Boolean(mixed && draw)
  const total = draw?.teams.length ?? 0

  useEffect(() => {
    const el = box.current!
    const root = document.getElementById('root')!
    root.inert = true
    document.body.style.overflow = 'hidden'
    el.focus()
    const t = setTimeout(() => setMixed(true), still ? 600 : 3600)
    return () => {
      clearTimeout(t)
      root.inert = false
      document.body.style.overflow = ''
    }
  }, [still])

  // Whole show stays under ~40 s however many teams there are.
  useEffect(() => {
    if (!revealing) return
    const pace = Math.max(900, Math.min(2600, 36_000 / total))
    const t = setTimeout(() => (index + 1 < total ? setIndex(index + 1) : onDone()), index + 1 < total ? pace : pace + 600)
    return () => clearTimeout(t)
  }, [revealing, index, total, onDone])

  return createPortal(
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Tirage au sort en cours" className="fixed inset-0 z-50 overflow-y-auto bg-night outline-none">
      <img src="/images/stadium.jpg" alt="" className="fixed inset-0 h-full w-full object-cover opacity-55" />
      <div className="fixed inset-0 bg-radial from-transparent to-night" />
      <div className="relative grid min-h-full place-items-center px-5 py-20">
        {!revealing ? (
          <div className="grid justify-items-center gap-10 text-center">
            <div className="relative grid size-72 place-items-center sm:size-96">
              {!still && <Orbit names={names} />}
              <motion.div animate={still ? {} : { y: [0, -34, 0], scale: [1, 1.06, 1] }} transition={{ repeat: Infinity, duration: 0.75, ease: 'easeInOut' }}>
                <Football size={180} speed={9} />
              </motion.div>
            </div>
            <h2 className="text-5xl italic sm:text-7xl" role="status">Tirage en cours…</h2>
          </div>
        ) : (
          <div className="w-full max-w-lg">
            <p className="mb-5 text-center font-display text-2xl font-bold">Équipe {index + 1} sur {total}</p>
            <AnimatePresence mode="wait">
              <motion.div
                key={index} aria-live="polite" style={{ transformPerspective: 1200 }}
                initial={{ rotateY: -88, scale: 0.8, opacity: 0 }} animate={{ rotateY: 0, scale: 1, opacity: 1 }} exit={{ x: -160, opacity: 0, transition: { duration: 0.16 } }}
                transition={{ type: 'spring', stiffness: 170, damping: 19 }}
              >
                <TeamCard team={draw!.teams[index]} large />
              </motion.div>
            </AnimatePresence>
            <div className="mt-6 h-1.5 overflow-hidden rounded-full bg-white/15" aria-hidden>
              <motion.div className="h-full bg-lime" animate={{ width: `${((index + 1) / total) * 100}%` }} />
            </div>
          </div>
        )}
      </div>
      {draw && <Button onClick={onDone} className="fixed! right-5 bottom-5 bg-night">Afficher toutes les équipes</Button>}
    </div>,
    document.body,
  )
}

function Orbit({ names }: { names: string[] }) {
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 260)
    return () => clearInterval(t)
  }, [])
  const slots = Math.min(8, names.length)
  return Array.from({ length: slots }, (_, i) => {
    const a = (i / slots) * 6.283 + tick * 0.16
    return (
      <motion.span
        key={i} aria-hidden className="absolute max-w-36 truncate font-display text-xl font-bold text-lime sm:text-2xl"
        animate={{ x: Math.cos(a) * (window.innerWidth < 640 ? 112 : 215), y: Math.sin(a) * 165, opacity: 0.55 + 0.45 * Math.sin(a) }}
        transition={{ duration: 0.26, ease: 'linear' }}
      >
        {names[(tick + i * 7) % names.length].split(' ')[0]}
      </motion.span>
    )
  })
}
