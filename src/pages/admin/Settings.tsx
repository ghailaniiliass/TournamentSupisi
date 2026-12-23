import { useState, type FormEvent } from 'react'
import { Button, Confirm, LoadError, Loading, Notice } from '../../components/ui'
import { useAsync } from '../../hooks/useAsync'
import { api, errorMessage } from '../../lib/api'
import type { TournamentInfo } from '../../lib/types'

export default function Settings() {
  const { data, error, reload } = useAsync(api.info)
  const [asking, setAsking] = useState(false)
  const [failure, setFailure] = useState('')
  if (!data) return error ? <LoadError message={error} onRetry={reload} /> : <Loading />
  const open = data.registrations_open

  return (
    <div className="grid gap-6">
      <h1 className="text-5xl">Paramètres du tournoi</h1>
      <section className="glass flex flex-wrap items-center justify-between gap-5 p-6">
        <div>
          <h2 className="flex items-center gap-3 text-3xl">
            <span className={`size-3.5 rounded-full ${open ? 'bg-lime' : 'bg-danger'}`} aria-hidden />
            Inscriptions {open ? 'ouvertes' : 'fermées'}
          </h2>
          <p className="mt-2 text-mist">{open ? 'Les étudiants peuvent s’inscrire.' : 'Toute nouvelle inscription est refusée.'}</p>
        </div>
        <Button look={open ? 'danger' : 'lime'} onClick={() => setAsking(true)}>{open ? 'Fermer les inscriptions' : 'Rouvrir les inscriptions'}</Button>
        {failure && <div className="w-full"><Notice>{failure}</Notice></div>}
      </section>
      <InfoForm info={data} />
      {asking && (
        <Confirm
          title={open ? 'Fermer les inscriptions ?' : 'Rouvrir les inscriptions ?'} action={open ? 'Fermer' : 'Rouvrir'} danger={open}
          onClose={() => setAsking(false)}
          onConfirm={async () => {
            setFailure('')
            try {
              await api.setRegistrations(!open)
            } catch (e) {
              setFailure(errorMessage(e))
            }
            setAsking(false)
            await reload()
          }}
        >
          {open ? 'Plus aucun étudiant ne pourra s’inscrire. Vous pourrez rouvrir à tout moment.' : 'Les étudiants pourront de nouveau s’inscrire.'}
        </Confirm>
      )}
    </div>
  )
}

const toLocalInput = (iso: string | null) => {
  if (!iso) return ''
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

function InfoForm({ info }: { info: TournamentInfo }) {
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ tone: 'ok' | 'error'; text: string }>()
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const date = String(f.get('starts_at'))
    setBusy(true)
    try {
      await api.updateInfo(date ? new Date(date).toISOString() : null, String(f.get('location')), String(f.get('announcement')))
      setResult({ tone: 'ok', text: 'Informations enregistrées. Elles sont visibles sur la page d’accueil.' })
    } catch (err) {
      setResult({ tone: 'error', text: errorMessage(err) })
    }
    setBusy(false)
  }
  return (
    <form onSubmit={submit} className="glass grid gap-5 p-6">
      <h2 className="text-3xl">Informations affichées sur l’accueil</h2>
      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <label htmlFor="starts_at" className="mb-2 block font-semibold">Date et heure</label>
          <input id="starts_at" name="starts_at" type="datetime-local" className="field" defaultValue={toLocalInput(info.starts_at)} />
        </div>
        <div>
          <label htmlFor="location" className="mb-2 block font-semibold">Lieu</label>
          <input id="location" name="location" className="field" maxLength={120} defaultValue={info.location ?? ''} />
        </div>
      </div>
      <div>
        <label htmlFor="announcement" className="mb-2 block font-semibold">Annonce</label>
        <textarea id="announcement" name="announcement" rows={3} maxLength={500} className="field" defaultValue={info.announcement ?? ''} />
        <p className="mt-2 text-base text-mist">Les champs vides ne sont pas affichés ou indiquent « Bientôt annoncé ».</p>
      </div>
      {result && <Notice tone={result.tone}>{result.text}</Notice>}
      <Button type="submit" look="lime" busy={busy} className="justify-self-start">Enregistrer</Button>
    </form>
  )
}
