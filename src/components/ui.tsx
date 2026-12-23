import { animate, motion, useReducedMotion } from 'framer-motion'
import { CircleAlert, LoaderCircle, RefreshCw } from 'lucide-react'
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { teamColor } from '../lib/format'
import type { Group, Team } from '../lib/types'

export function AnimatedNumber({ value }: { value: number }) {
  const [shown, setShown] = useState(0)
  const from = useRef(0)
  const still = useReducedMotion()
  useEffect(() => {
    if (still) return setShown(value)
    const c = animate(from.current, value, {
      duration: 0.9,
      ease: 'easeOut',
      onUpdate: (v) => setShown((from.current = Math.round(v))),
    })
    return () => c.stop()
  }, [value, still])
  return <span className="tabular-nums">{shown}</span>
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean; look?: 'lime' | 'ghost' | 'danger' }
export function Button({ busy, look = 'ghost', className = '', children, disabled, ...props }: ButtonProps) {
  return (
    <button type="button" {...props} disabled={disabled || busy} aria-busy={busy} className={`btn btn-${look} ${className}`}>
      {busy && <LoaderCircle className="size-5 animate-spin" aria-hidden />}
      {children}
    </button>
  )
}

export function Notice({ children, tone = 'error' }: { children: ReactNode; tone?: 'error' | 'ok' }) {
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-2.5 rounded-[9px] border px-4 py-3 text-base ${
        tone === 'error' ? 'border-danger/50 bg-danger/10 text-[#ffc9c5]' : 'border-lime/40 bg-lime/10 text-[#e4ffa3]'
      }`}
    >
      {tone === 'error' && <CircleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />}
      <span>{children}</span>
    </p>
  )
}

export function Loading({ label = 'Chargement…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-20 text-mist">
      <LoaderCircle className="size-6 animate-spin text-lime" aria-hidden /> {label}
    </div>
  )
}

export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="mx-auto grid max-w-lg justify-items-center gap-4 py-16">
      <Notice>{message}</Notice>
      <Button onClick={onRetry}>
        <RefreshCw className="size-4" aria-hidden /> Réessayer
      </Button>
    </div>
  )
}

const GROUP_CLASS: Record<Group, string> = { G1: 'text-g1', G2: 'text-g2', G3: 'text-g3' }
export const GroupBadge = ({ group }: { group: Group }) => (
  <span className={`inline-block rounded-[5px] bg-white/8 px-2 py-0.5 text-sm font-semibold ${GROUP_CLASS[group]}`}>{group}</span>
)

export function TeamCard({ team, delay = 0, large = false }: { team: Team; delay?: number; large?: boolean }) {
  const color = teamColor(team.number)
  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}
      className="team-card glass relative overflow-hidden"
      style={{ borderTopColor: color, borderTopWidth: 3 }}
    >
      <header className="flex items-end justify-between px-5 pt-5">
        <h3 className={large ? 'text-5xl' : 'text-3xl'}>{team.name}</h3>
        <span aria-hidden className={`font-display leading-[0.8] font-extrabold ${large ? 'text-8xl' : 'text-6xl'}`} style={{ color }}>
          {team.number}
        </span>
      </header>
      <ol className="px-5 pt-4 pb-3">
        {team.players.map((p, i) => (
          <motion.li
            key={i}
            initial={{ opacity: 0, x: -14 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: delay + 0.15 + i * (large ? 0.13 : 0.04) }}
            className={`flex items-center gap-3 border-t border-white/8 py-2.5 ${large ? 'text-xl' : ''}`}
          >
            <span className="w-4 font-display font-bold tabular-nums" style={{ color }}>
              {i + 1}
            </span>
            <span className="min-w-0 flex-1 font-medium break-words">{p.full_name}</span>
            <GroupBadge group={p.group} />
          </motion.li>
        ))}
      </ol>
    </motion.article>
  )
}

export const TeamGrid = ({ teams }: { teams: Team[] }) => (
  <div className="team-grid grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
    {teams.map((t, i) => (
      <TeamCard key={t.number} team={t} delay={Math.min(i * 0.07, 0.6)} />
    ))}
  </div>
)

/** Native <dialog>: focus trap, Escape and background inertness come for free. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    if (!el.open) el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onMouseDown={(e) => e.target === ref.current && onClose()}
      className="m-auto w-[min(92vw,30rem)] rounded-[14px] border border-white/15 bg-deep p-0 text-white backdrop:bg-black/75"
    >
      <div className="grid gap-5 p-6">
        <h2 className="text-3xl">{title}</h2>
        {children}
      </div>
    </dialog>
  )
}

export function Confirm(props: {
  title: string
  children: ReactNode
  action: string
  danger?: boolean
  onConfirm: () => Promise<void>
  onClose: () => void
}) {
  const [busy, setBusy] = useState(false)
  return (
    <Modal title={props.title} onClose={() => !busy && props.onClose()}>
      <div className="text-mist">{props.children}</div>
      <div className="flex flex-wrap justify-end gap-3">
        <Button onClick={props.onClose} disabled={busy}>Retour</Button>
        <Button
          look={props.danger ? 'danger' : 'lime'}
          busy={busy}
          onClick={async () => {
            setBusy(true)
            await props.onConfirm()
            setBusy(false)
          }}
        >
          {props.action}
        </Button>
      </div>
    </Modal>
  )
}
