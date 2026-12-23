import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Check, Lock } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Football } from '../components/Football'
import { Button, GroupBadge, LoadError, Loading, Notice } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { ApiError, api, errorMessage } from '../lib/api'
import { GROUPS, GROUP_YEAR, type Group } from '../lib/types'

export default function Register() {
  const info = useAsync(api.info)
  const [name, setName] = useState('')
  const [group, setGroup] = useState<Group>()
  const [errors, setErrors] = useState<{ name?: string; group?: string; form?: string }>({})
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<{ full_name: string; group: Group }>()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    const clean = name.trim()
    const next = {
      name: !clean ? 'Indiquez votre nom complet.' : !/\s/.test(clean) ? 'Indiquez votre prénom et votre nom.' : undefined,
      group: group ? undefined : 'Choisissez votre groupe.',
    }
    setErrors(next)
    if (next.name) return document.getElementById('nom')?.focus()
    if (!group) return
    setBusy(true)
    try {
      setDone(await api.register(clean, group))
    } catch (err) {
      const code = err instanceof ApiError ? err.code : ''
      if (code === 'REGISTRATIONS_CLOSED') await info.reload()
      setErrors(code.startsWith('NAME_') ? { name: errorMessage(err) } : { form: errorMessage(err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative isolate overflow-hidden">
      <img src="/images/stadium.jpg" alt="" className="absolute inset-0 -z-10 h-full w-full object-cover object-right opacity-45" />
      <div className="absolute inset-0 -z-10 bg-linear-to-b from-night/40 to-night" />
      <div className="shell grid min-h-[calc(100dvh-4.5rem)] items-center py-14">
        <div className="mx-auto w-full max-w-xl">
          {info.loading ? (
            <Loading />
          ) : info.error && !info.data ? (
            <LoadError message={info.error} onRetry={info.reload} />
          ) : done ? (
            <Success player={done} onAgain={() => { setDone(undefined); setName(''); setGroup(undefined); setErrors({}) }} />
          ) : !info.data?.registrations_open ? (
            <div className="glass grid justify-items-center gap-5 p-10 text-center">
              <Lock className="size-12 text-lime" aria-hidden />
              <h1 className="text-4xl">Les inscriptions au tournoi sont actuellement fermées.</h1>
              <Link to="/equipes" className="btn btn-ghost">Voir les équipes</Link>
            </div>
          ) : (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
              <h1 className="text-6xl italic sm:text-7xl">Entrez sur le terrain</h1>
              <form onSubmit={submit} noValidate className="glass mt-8 grid gap-7 p-6 sm:p-8">
                <div>
                  <label htmlFor="nom" className="mb-2 block font-semibold">Nom complet</label>
                  <input
                    id="nom" className="field" autoComplete="name" maxLength={80} placeholder="Prénom et nom"
                    value={name} onChange={(e) => setName(e.target.value)}
                    aria-invalid={!!errors.name} aria-describedby={errors.name ? 'nom-erreur' : undefined}
                  />
                  {errors.name && <p id="nom-erreur" role="alert" className="mt-2 text-danger">{errors.name}</p>}
                </div>
                <fieldset aria-describedby={errors.group ? 'groupe-erreur' : undefined}>
                  <legend className="mb-2 font-semibold">Groupe</legend>
                  <div className="grid grid-cols-3 gap-3">
                    {GROUPS.map((g) => (
                      <label
                        key={g}
                        className="relative grid justify-items-center rounded-[9px] border border-white/24 bg-[#04070c]/70 px-1 py-4 text-center transition-colors hover:border-white/50 has-checked:border-lime has-checked:bg-lime has-checked:text-night has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-lime"
                      >
                        <input type="radio" name="groupe" value={g} checked={group === g} onChange={() => setGroup(g)} className="absolute inset-0 opacity-0" />
                        <span className="font-display text-4xl leading-none font-extrabold">{g}</span>
                        <span className="mt-1.5 text-sm sm:text-base">{GROUP_YEAR[g]}</span>
                      </label>
                    ))}
                  </div>
                  {errors.group && <p id="groupe-erreur" role="alert" className="mt-2 text-danger">{errors.group}</p>}
                </fieldset>
                {errors.form && <Notice>{errors.form}</Notice>}
                <Button type="submit" look="lime" busy={busy} className="btn-big w-full">Confirmer mon inscription</Button>
                <p className="text-base text-mist">Votre nom et votre groupe seront visibles sur la page des équipes après le tirage.</p>
              </form>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  )
}

function Success({ player, onAgain }: { player: { full_name: string; group: Group }; onAgain: () => void }) {
  const still = useReducedMotion()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [])
  const confetti = useMemo(
    () => Array.from({ length: 46 }, (_, i) => ({
      x: Math.cos((i / 46) * 6.283) * (130 + Math.random() * 260),
      y: Math.sin((i / 46) * 6.283) * (110 + Math.random() * 220) - 60,
      r: Math.random() * 720 - 360,
      c: ['#b6ff00', '#ffffff', '#4fd8ff', '#ffb84d'][i % 4],
    })),
    [],
  )
  return (
    <motion.div initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} className="glass relative grid justify-items-center gap-6 px-6 py-12 text-center sm:px-10">
      <div className="relative grid place-items-center">
        <AnimatePresence>
          {!still && confetti.map((p, i) => (
            <motion.span
              key={i} aria-hidden className="absolute h-3 w-1.5 rounded-[1px]" style={{ background: p.c }}
              initial={{ opacity: 1, x: 0, y: 0 }}
              animate={{ x: p.x, y: [0, p.y, p.y + 240], rotate: p.r, opacity: [1, 1, 0] }}
              transition={{ duration: 2.2, delay: 0.35, ease: 'easeOut' }}
            />
          ))}
        </AnimatePresence>
        <motion.div initial={still ? false : { y: -320, rotate: -120 }} animate={{ y: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 110, damping: 9 }}>
          <Football size={150} speed={1.2} />
        </motion.div>
        <motion.span
          initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.75, type: 'spring', stiffness: 260, damping: 14 }}
          className="absolute -right-2 -bottom-2 grid size-13 place-items-center rounded-full border-4 border-deep bg-lime text-night"
        >
          <Check className="size-7" strokeWidth={3.5} aria-hidden />
        </motion.span>
      </div>
      <h1 ref={heading} tabIndex={-1} className="text-4xl outline-none sm:text-5xl">
        Félicitations ! Votre inscription au tournoi SUP ISI est confirmée.
      </h1>
      <p className="flex flex-wrap items-center justify-center gap-3 text-xl font-semibold">
        {player.full_name} <GroupBadge group={player.group} />
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link to="/" className="btn btn-lime">Retour à l’accueil</Link>
        <Button onClick={onAgain}>Inscrire un autre joueur</Button>
      </div>
    </motion.div>
  )
}
