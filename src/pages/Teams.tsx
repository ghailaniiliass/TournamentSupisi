import { motion } from 'framer-motion'
import { Search } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Football } from '../components/Football'
import { AnimatedNumber, LoadError, Loading, TeamGrid } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { api } from '../lib/api'
import { searchKey } from '../lib/format'

export default function Teams() {
  const { data, error, loading, reload } = useAsync(api.publishedTeams, 30_000)
  const [query, setQuery] = useState('')
  if (loading) return <Loading />
  if (error && data === undefined) return <LoadError message={error} onRetry={reload} />

  const key = searchKey(query)
  const teams = data?.teams.filter((t) => t.players.some((p) => searchKey(p.full_name).includes(key))) ?? []

  return (
    <div className="shell py-14">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <h1 className="text-7xl italic sm:text-8xl">Les équipes</h1>
        {data && (
          <p className="flex items-center gap-3">
            <span className="font-display text-6xl leading-none font-extrabold text-lime"><AnimatedNumber value={data.teams.length} /></span>
            {data.teams.length < 2 ? 'équipe' : 'équipes'}
          </p>
        )}
      </div>
      {!data ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid justify-items-center gap-7 py-20 text-center">
          <Football size={170} />
          <p className="max-w-lg font-display text-3xl font-bold">Le tirage au sort n’a pas encore été effectué.</p>
          <Link to="/inscription" className="btn btn-lime">S’inscrire au tournoi</Link>
        </motion.div>
      ) : (
        <>
          <div className="relative my-8 max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-mist" aria-hidden />
            <input type="search" className="field pl-12" placeholder="Chercher un joueur" aria-label="Chercher un joueur" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          {teams.length ? <TeamGrid teams={teams} /> : <p className="py-14 text-center text-mist">Aucun joueur ne correspond à « {query} ».</p>}
        </>
      )}
    </div>
  )
}
