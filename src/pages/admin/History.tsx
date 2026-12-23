import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { LoadError, Loading } from '../../components/ui'
import { useAsync } from '../../hooks/useAsync'
import { api } from '../../lib/api'
import { formatDate, plural } from '../../lib/format'
import { MODE_LABEL } from '../../lib/types'

export default function History() {
  const { data, error, reload } = useAsync(api.draws)
  if (!data) return error ? <LoadError message={error} onRetry={reload} /> : <Loading />
  return (
    <div className="grid gap-6">
      <h1 className="text-5xl">Historique des tirages</h1>
      {!data.length ? (
        <div className="glass grid justify-items-center gap-5 px-6 py-16 text-center">
          <p className="text-mist">Aucun tirage confirmé pour le moment.</p>
          <Link to="/admin/tirage" className="btn btn-lime">Préparer un tirage</Link>
        </div>
      ) : (
        <ul className="glass overflow-hidden">
          {data.map((d) => (
            <li key={d.id} className="border-b border-white/10 last:border-0">
              <Link to={`/admin/historique/${d.id}`} className="flex items-center gap-5 px-5 py-5 -outline-offset-3 hover:bg-white/5 sm:px-6">
                <span className="w-12 font-display text-5xl leading-none font-extrabold" aria-hidden>{d.number}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-lg font-semibold">
                    Tirage n° {d.number}
                    {d.status === 'published' && <span className="rounded-[5px] bg-lime px-2 text-base text-night">Publié</span>}
                  </span>
                  <span className="mt-1 block text-mist">
                    {formatDate(d.confirmed_at)}, {plural(d.team_count, 'équipe')}, {plural(d.unassigned_count, 'joueur non affecté', 'joueurs non affectés')}, {MODE_LABEL[d.mode].toLowerCase()}
                  </span>
                </span>
                <ChevronRight className="size-6 shrink-0 text-mist" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
