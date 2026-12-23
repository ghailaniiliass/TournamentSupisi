import { Check, RotateCcw, Trash2 } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { DrawResult, ExportButtons } from '../../components/DrawResult'
import { DrawStage } from '../../components/DrawStage'
import { Button, Confirm, LoadError, Loading, Notice } from '../../components/ui'
import { useAsync } from '../../hooks/useAsync'
import { api, errorMessage } from '../../lib/api'
import { plural } from '../../lib/format'
import { MODE_LABEL, type Draw, type DrawMode } from '../../lib/types'

const MODES: { id: DrawMode; text: string }[] = [
  { id: 'random', text: 'Tous les joueurs sont mélangés, sans tenir compte de leur groupe.' },
  { id: 'balanced', text: 'Les joueurs G1, G2 et G3 sont répartis le plus également possible entre les équipes.' },
]
const load = async () => {
  const [players, draft] = await Promise.all([api.players(), api.draft()])
  return { players, draft }
}

export default function DrawPage() {
  const { data, error, reload, setData } = useAsync(load)
  const [mode, setMode] = useState<DrawMode>('random')
  const [stage, setStage] = useState<{ draw?: Draw }>()
  const [asking, setAsking] = useState<'confirm' | 'cancel'>()
  const [failure, setFailure] = useState('')
  const navigate = useNavigate()
  const closeStage = useCallback(() => setStage(undefined), [])
  if (!data) return error ? <LoadError message={error} onRetry={reload} /> : <Loading />

  const { players, draft } = data
  const teams = Math.floor(players.length / 5)
  const launch = async (m: DrawMode) => {
    setFailure('')
    setStage({})
    try {
      const draw = await api.generateDraw(m)
      setData({ players, draft: draw })
      setStage({ draw })
    } catch (e) {
      setStage(undefined)
      setFailure(errorMessage(e))
    }
  }

  return (
    <div className="grid gap-7">
      <div className="no-print">
        <h1 className="text-5xl">{draft ? 'Aperçu du tirage' : 'Tirage au sort'}</h1>
        {draft && (
          <p className="mt-2 max-w-2xl text-mist">
            {MODE_LABEL[draft.mode]}, {plural(draft.teams.length, 'équipe')} et {plural(draft.unassigned.length, 'joueur non affecté', 'joueurs non affectés')}. Rien n’est définitif tant que vous n’avez pas confirmé.
          </p>
        )}
      </div>
      {failure && <Notice>{failure}</Notice>}
      {draft ? (
        <>
          <div className="no-print flex flex-wrap gap-2.5">
            <Button look="lime" onClick={() => setAsking('confirm')}><Check className="size-5" aria-hidden /> Confirmer et enregistrer</Button>
            <Button onClick={() => launch(draft.mode)}><RotateCcw className="size-5" aria-hidden /> Relancer</Button>
            <Button onClick={() => setAsking('cancel')}><Trash2 className="size-5" aria-hidden /> Annuler ce tirage</Button>
          </div>
          <DrawResult key={draft.id} draw={draft} />
          <ExportButtons draw={draft} />
        </>
      ) : (
        <div className="glass grid gap-8 p-6 sm:p-9">
          <dl className="grid grid-cols-3 gap-4">
            {[['Joueurs', players.length], ['Équipes', teams], ['Restants', players.length % 5]].map(([label, n]) => (
              <div key={label} className="flex flex-col-reverse justify-end">
                <dt className="leading-tight text-mist">{label}</dt>
                <dd className="font-display text-6xl leading-none font-extrabold sm:text-8xl">{n}</dd>
              </div>
            ))}
          </dl>
          <fieldset>
            <legend className="mb-3 font-semibold">Mode de tirage</legend>
            <div className="grid gap-3 md:grid-cols-2">
              {MODES.map((m) => (
                <label key={m.id} className="flex gap-4 rounded-[9px] border border-white/20 p-5 hover:border-white/45 has-checked:border-lime has-checked:bg-lime/8">
                  <input type="radio" name="mode" checked={mode === m.id} onChange={() => setMode(m.id)} className="mt-1 size-5 shrink-0 accent-lime" />
                  <span>
                    <span className="block text-lg font-semibold">{MODE_LABEL[m.id]}</span>
                    <span className="mt-1 block text-mist">{m.text}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {teams === 0 && <p className="text-mist">Il faut au moins 5 joueurs inscrits pour lancer un tirage.</p>}
          <Button look="lime" className="btn-big sweep justify-self-start max-sm:w-full" disabled={!teams} onClick={() => launch(mode)}>
            Lancer le tirage <span aria-hidden>⚽</span>
          </Button>
        </div>
      )}
      {stage && <DrawStage draw={stage.draw} names={players.map((p) => p.full_name)} onDone={closeStage} />}
      {asking === 'confirm' && draft && (
        <Confirm
          title="Confirmer ce tirage ?" action="Confirmer et enregistrer" onClose={() => setAsking(undefined)}
          onConfirm={async () => {
            try {
              const saved = await api.confirmDraw(draft.id)
              navigate(`/admin/historique/${saved.id}`)
            } catch (e) {
              setAsking(undefined)
              setFailure(errorMessage(e))
              await reload()
            }
          }}
        >
          Les équipes seront enregistrées définitivement dans l’historique. Les étudiants ne les verront qu’après publication.
        </Confirm>
      )}
      {asking === 'cancel' && draft && (
        <Confirm
          title="Annuler ce tirage ?" action="Annuler le tirage" danger onClose={() => setAsking(undefined)}
          onConfirm={async () => {
            try {
              await api.cancelDraft(draft.id)
            } catch (e) {
              setFailure(errorMessage(e))
            }
            setAsking(undefined)
            await reload()
          }}
        >
          Les équipes de cet aperçu seront perdues.
        </Confirm>
      )}
    </div>
  )
}
