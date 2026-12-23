import { ArrowLeft, Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { DrawResult, ExportButtons } from '../../components/DrawResult'
import { Button, Confirm, LoadError, Loading, Notice } from '../../components/ui'
import { useAsync } from '../../hooks/useAsync'
import { api, errorMessage } from '../../lib/api'
import { formatDate, plural } from '../../lib/format'
import { MODE_LABEL } from '../../lib/types'

export default function HistoryDetail() {
  const { id = '' } = useParams()
  const { data: draw, error, reload } = useAsync(() => api.draw(id))
  const [asking, setAsking] = useState(false)
  const [failure, setFailure] = useState('')
  if (draw === undefined) return error ? <LoadError message={error} onRetry={reload} /> : <Loading />

  const back = (
    <Link to="/admin/historique" className="no-print inline-flex items-center gap-2 justify-self-start py-1 text-mist hover:text-white">
      <ArrowLeft className="size-5" aria-hidden /> Historique
    </Link>
  )
  if (!draw) return <div className="grid gap-5">{back}<h1 className="text-5xl">Tirage introuvable</h1></div>

  const published = draw.status === 'published'
  return (
    <div className="grid gap-6">
      <div className="no-print grid gap-5">
        {back}
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <h1 className="text-5xl">Tirage n° {draw.number}</h1>
            <p className="mt-2 text-mist">
              {MODE_LABEL[draw.mode]}, confirmé le {formatDate(draw.confirmed_at!)}, {plural(draw.teams.length, 'équipe')}
            </p>
          </div>
          <Button look={published ? 'ghost' : 'lime'} onClick={() => setAsking(true)}>
            {published ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
            {published ? 'Retirer du site' : 'Publier les équipes'}
          </Button>
        </div>
        {published && <Notice tone="ok">Ce tirage est visible par tous sur la page <Link to="/equipes" className="font-semibold underline">Les équipes</Link>.</Notice>}
        {failure && <Notice>{failure}</Notice>}
        <ExportButtons draw={draw} />
      </div>
      <DrawResult draw={draw} />
      {asking && (
        <Confirm
          title={published ? 'Retirer les équipes du site ?' : 'Publier les équipes ?'}
          action={published ? 'Retirer du site' : 'Publier'}
          onClose={() => setAsking(false)}
          onConfirm={async () => {
            setFailure('')
            try {
              await api.setPublished(draw.id, !published)
            } catch (e) {
              setFailure(errorMessage(e))
            }
            setAsking(false)
            await reload()
          }}
        >
          {published
            ? 'Les étudiants ne verront plus les équipes. Le tirage reste dans l’historique.'
            : 'Les noms et groupes des joueurs seront visibles par tous. Si un autre tirage est publié, celui-ci le remplacera.'}
        </Confirm>
      )}
    </div>
  )
}
