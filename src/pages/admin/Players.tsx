import { Download, Pencil, Search, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button, Confirm, GroupBadge, LoadError, Loading, Modal, Notice } from '../../components/ui'
import { useAsync } from '../../hooks/useAsync'
import { api, errorMessage } from '../../lib/api'
import { exportPlayers } from '../../lib/exports'
import { formatDate, plural, searchKey } from '../../lib/format'
import { GROUPS, GROUP_YEAR, type Group, type Player } from '../../lib/types'

export default function Players() {
  const { data, error, reload } = useAsync(api.players, 30_000)
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<Group | ''>('')
  const [editing, setEditing] = useState<Player>()
  const [deleting, setDeleting] = useState<Player>()
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string }>()
  if (!data) return error ? <LoadError message={error} onRetry={reload} /> : <Loading />

  const key = searchKey(query)
  const shown = data.filter((p) => (!group || p.group === group) && searchKey(p.full_name).includes(key))
  const actions = (p: Player) => (
    <>
      <button type="button" className="grid size-11 place-items-center rounded-[9px] hover:bg-white/10" aria-label={`Modifier ${p.full_name}`} onClick={() => setEditing(p)}>
        <Pencil className="size-5" />
      </button>
      <button type="button" className="grid size-11 place-items-center rounded-[9px] text-danger hover:bg-danger/15" aria-label={`Supprimer ${p.full_name}`} onClick={() => setDeleting(p)}>
        <Trash2 className="size-5" />
      </button>
    </>
  )

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-5xl">Joueurs</h1>
          <p className="mt-2 text-mist" aria-live="polite">
            {plural(data.length, 'joueur inscrit', 'joueurs inscrits')}
            {shown.length !== data.length && `, ${plural(shown.length, 'affiché')}`}
          </p>
        </div>
        <Button onClick={() => exportPlayers(shown)} disabled={!shown.length}>
          <Download className="size-5" aria-hidden /> Exporter en CSV
        </Button>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-mist" aria-hidden />
          <input type="search" className="field pl-12" placeholder="Rechercher un nom" aria-label="Rechercher un joueur" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div role="group" aria-label="Filtrer par groupe" className="grid grid-cols-4 gap-1 rounded-[9px] border border-white/15 p-1">
          {(['', ...GROUPS] as const).map((g) => (
            <button key={g} type="button" aria-pressed={group === g} onClick={() => setGroup(g)} className={`min-h-10 rounded-md px-4 font-semibold ${group === g ? 'bg-lime text-night' : 'hover:bg-white/10'}`}>
              {g || 'Tous'}
            </button>
          ))}
        </div>
      </div>
      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
      {error && <Notice>{error}</Notice>}
      {!shown.length ? (
        <p className="glass px-6 py-16 text-center text-mist">{data.length ? 'Aucun joueur ne correspond à cette recherche.' : 'Aucune inscription pour le moment.'}</p>
      ) : (
        <div className="glass overflow-hidden">
          <table className="w-full text-left">
            <thead className="border-b border-white/12 text-base text-mist max-sm:sr-only">
              <tr>
                <th scope="col" className="px-5 py-3.5 font-medium">Nom complet</th>
                <th scope="col" className="px-3 py-3.5 font-medium">Groupe</th>
                <th scope="col" className="px-3 py-3.5 font-medium">Inscrit le</th>
                <th scope="col" className="px-3 py-3.5"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((p) => (
                <tr key={p.id} className="border-b border-white/8 last:border-0 hover:bg-white/4 max-sm:grid max-sm:grid-cols-[auto_1fr_auto] max-sm:items-center max-sm:py-2">
                  <td className="px-5 font-semibold break-words max-sm:col-span-2 max-sm:pr-2 sm:py-2">{p.full_name}</td>
                  <td className="px-3 max-sm:order-2 max-sm:pr-0 max-sm:pl-5"><GroupBadge group={p.group} /></td>
                  <td className="px-3 whitespace-nowrap text-mist max-sm:order-3 max-sm:text-base">{formatDate(p.created_at)}</td>
                  <td className="px-3 max-sm:order-1 max-sm:row-span-2"><div className="flex justify-end">{actions(p)}</div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && (
        <EditPlayer
          player={editing}
          onClose={() => setEditing(undefined)}
          onSaved={() => { setEditing(undefined); setNotice({ tone: 'ok', text: 'Joueur modifié.' }); void reload() }}
        />
      )}
      {deleting && (
        <Confirm
          title="Supprimer ce joueur ?" action="Supprimer" danger onClose={() => setDeleting(undefined)}
          onConfirm={async () => {
            try {
              await api.deletePlayer(deleting.id)
              setNotice({ tone: 'ok', text: `${deleting.full_name} a été supprimé.` })
            } catch (e) {
              setNotice({ tone: 'error', text: errorMessage(e) })
            }
            setDeleting(undefined)
            await reload()
          }}
        >
          L’inscription de <strong className="text-white">{deleting.full_name}</strong> sera supprimée définitivement. Son nom reste visible dans les tirages déjà confirmés.
        </Confirm>
      )}
    </div>
  )
}

function EditPlayer({ player, onClose, onSaved }: { player: Player; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(player.full_name)
  const [group, setGroup] = useState(player.group)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      await api.updatePlayer(player.id, name, group)
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }
  return (
    <Modal title="Modifier le joueur" onClose={onClose}>
      <form onSubmit={submit} className="grid gap-5">
        <div>
          <label htmlFor="edit-name" className="mb-2 block font-semibold">Nom complet</label>
          <input id="edit-name" className="field" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label htmlFor="edit-group" className="mb-2 block font-semibold">Groupe</label>
          <select id="edit-group" className="field" value={group} onChange={(e) => setGroup(e.target.value as Group)}>
            {GROUPS.map((g) => <option key={g} value={g}>{g} ({GROUP_YEAR[g]})</option>)}
          </select>
        </div>
        {error && <Notice>{error}</Notice>}
        <div className="flex justify-end gap-3">
          <Button onClick={onClose}>Annuler</Button>
          <Button type="submit" look="lime" busy={busy}>Enregistrer</Button>
        </div>
      </form>
    </Modal>
  )
}
